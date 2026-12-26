using System.Text.Json;
using System.Text.Json.Serialization;
using System.Diagnostics;
using System.Net;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Plugins;
using ReelStreamer.Core.Rar;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Core.Streamen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Server;

if (args.Contains("--wizard", StringComparer.OrdinalIgnoreCase))
{
    var dataIndex = Array.FindIndex(args, a => a.Equals("--Data", StringComparison.OrdinalIgnoreCase));
    var dataOptie = dataIndex >= 0 && dataIndex + 1 < args.Length ? args[dataIndex + 1] : null;
    var dataMap = dataOptie ?? args.FirstOrDefault(a => a.StartsWith("--Data=", StringComparison.OrdinalIgnoreCase))?.Split('=', 2)[1]
        ?? Path.Combine(AppContext.BaseDirectory, "data");
    var wizard = new InstallatieWizard(Console.In, Console.Out);
    var inrichtingIndex = Array.FindIndex(args, a => a.Equals("--inrichting", StringComparison.OrdinalIgnoreCase));
    var inrichtingPad = inrichtingIndex >= 0 && inrichtingIndex + 1 < args.Length ? args[inrichtingIndex + 1] : null;
    if (await wizard.ProbeerInrichtingBestandAsync(dataMap, inrichtingPad)) return;
    Environment.ExitCode = await wizard.UitvoerenAsync(dataMap);
    return;
}

var vroegeDataIndex = Array.FindIndex(args, a => a.Equals("--Data", StringComparison.OrdinalIgnoreCase));
var vroegeDataMap = vroegeDataIndex >= 0 && vroegeDataIndex + 1 < args.Length ? args[vroegeDataIndex + 1]
    : args.FirstOrDefault(a => a.StartsWith("--Data=", StringComparison.OrdinalIgnoreCase))?.Split('=', 2)[1]
        ?? Environment.GetEnvironmentVariable("Data") ?? Path.Combine(AppContext.BaseDirectory, "data");
var urlsOpgegeven = args.Any(a => a.Equals("--urls", StringComparison.OrdinalIgnoreCase) || a.StartsWith("--urls=", StringComparison.OrdinalIgnoreCase))
    || !string.IsNullOrWhiteSpace(Environment.GetEnvironmentVariable("ASPNETCORE_URLS"));
if (!urlsOpgegeven && Microsoft.Extensions.Hosting.WindowsServices.WindowsServiceHelpers.IsWindowsService())
{
    var modusPad = Path.Combine(vroegeDataMap, "gebruikers-modus.txt");
    var meerdereGebruikers = File.Exists(modusPad) && File.ReadAllText(modusPad).Trim().Equals("meerdere", StringComparison.OrdinalIgnoreCase);
    args = [.. args, "--urls", meerdereGebruikers ? "http://0.0.0.0:8100" : "http://127.0.0.1:8100"];
}
var builder = WebApplication.CreateSlimBuilder(args);
builder.Host.UseWindowsService(options => options.ServiceName = "ReelStreamer");
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.TypeInfoResolverChain.Insert(0, ServerJson.Default));
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.TypeInfoResolverChain.Insert(1, PluginJson.Default));
builder.Services.AddOpenApi();

var data = builder.Configuration["Data"] ?? Path.Combine(AppContext.BaseDirectory, "data");
await new InstallatieWizard(Console.In, Console.Out).ProbeerInrichtingBestandAsync(data,
    builder.Configuration["inrichting"] ?? Environment.GetCommandLineArgs().SkipWhile(a => !a.Equals("--inrichting", StringComparison.OrdinalIgnoreCase)).Skip(1).FirstOrDefault());
var instellingenOpslag = new InstellingenOpslag(data);
builder.Services.AddSingleton(instellingenOpslag);
builder.Services.AddSingleton<ActieveStreams>();
builder.Services.AddSingleton<VideoOmzettingStatus>();
builder.Services.AddSingleton(sp => new ServerUpdateBeheer(data,
    typeof(Program).Assembly.GetName().Version ?? new Version(0, 0)));
builder.Services.AddSingleton(sp => new ServerUpdateWorker(sp.GetRequiredService<InstellingenOpslag>(), sp.GetRequiredService<ServerUpdateBeheer>(),
    sp.GetRequiredService<ActieveStreams>(), sp.GetRequiredService<IHostApplicationLifetime>(), data, sp.GetRequiredService<ILogger<ServerUpdateWorker>>()));
builder.Services.AddSingleton(_ =>
{
    var opslag = new GebruikersOpslag(data);
    var naam = Environment.GetEnvironmentVariable("REELSTREAMER_HERSTEL_NAAM");
    var wachtwoord = Environment.GetEnvironmentVariable("REELSTREAMER_HERSTEL_WACHTWOORD");
    if (naam is not null || wachtwoord is not null)
    {
        Environment.SetEnvironmentVariable("REELSTREAMER_HERSTEL_NAAM", null);
        Environment.SetEnvironmentVariable("REELSTREAMER_HERSTEL_WACHTWOORD", null);
        if (naam is null || wachtwoord is null || !opslag.HerstelWachtwoord(naam, wachtwoord))
            throw new InvalidOperationException("Wachtwoordherstel is niet uitgevoerd; controleer de herstelnaam en een wachtwoord van minstens 10 tekens.");
    }
    return opslag;
});
builder.Services.AddSingleton<ReelStreamer.Core.Nntp.Snelheidslimiet>();
builder.Services.AddSingleton<Verbindingen>();
builder.Services.AddSingleton(sp => new VerbruikOpslag(data));
builder.Services.AddSingleton(new MeldingenOpslag(data));
builder.Services.AddSingleton<IWensMeldingenVerzender,WensMeldingenVerzender>();
builder.Services.AddSingleton<ReelStreamer.Core.Nntp.IUsenetVerbruik>(sp => sp.GetRequiredService<VerbruikOpslag>());
builder.Services.AddHostedService<VerbruikFlusher>();
builder.Services.AddHostedService<Vindbaar>();
builder.Logging.Services.AddSingleton<ILoggerProvider>(sp => new PersistentLoggerProvider(sp.GetRequiredService<VerbruikOpslag>()));
builder.Services.AddSingleton(new NzbOpslag(data));
builder.Services.AddSingleton(_ => new StreamVerkeer());
builder.Services.AddSingleton(sp => new StreamSessies(() => sp.GetRequiredService<Verbindingen>().Stream, verkeer: sp.GetRequiredService<StreamVerkeer>()));
// Downloaden gebruikt de stream-pool (spots houden de sync-pool). Hulpprogramma's één keer zoeken.
var zevenZip = new Lazy<IUitpakker?>(ZevenZip.Zoek);
var unrar = new Lazy<IMeeUitpakker?>(Unrar.Zoek);
var par2 = new Lazy<IHersteller?>(Par2.Zoek);
var ffprobe = new Lazy<string?>(IngebouwdeOndertitels.ZoekProbe);
var ffmpegOndertitels = new Lazy<string?>(IngebouwdeOndertitels.ZoekFfmpeg);
builder.Services.AddSingleton(_ => new WachtwoordBoek(data));
builder.Services.AddSingleton(sp => new BekendeWachtwoorden(sp.GetRequiredService<WachtwoordBoek>(), sp.GetRequiredService<SpotIndex>(),
    () => sp.GetRequiredService<InstellingenOpslag>().LeesInstellingen().WachtwoordenOfStandaard));
builder.Services.AddSingleton(sp => new DownloadBeheer(data, () => sp.GetRequiredService<Verbindingen>().Stream, () => zevenZip.Value, () => par2.Value,
    werkte: (id, ww) => sp.GetRequiredService<BekendeWachtwoorden>().Werkte(id, ww),
    downloadMap: sp.GetRequiredService<InstellingenOpslag>().LeesInstellingen().DownloadMap,
    // Minstens 1 verbinding vrijhouden voor direct afspelen: zonder reservering kan een download
    // alle StreamVerbindingen bezet houden, waardoor een nieuw afspeelverzoek stil blijft wachten
    // op een vrije verbinding (geen foutmelding) tot de speler zelf na ~30s opgeeft.
    paralleliteit: () => Math.Max(1, sp.GetRequiredService<InstellingenOpslag>().LeesInstellingen().Verbindingen.StreamVerbindingen - 1),
    meeUitpakker: () => unrar.Value) { Verkeer = sp.GetRequiredService<StreamVerkeer>() });

builder.Services.AddSingleton(_ => new SpotIndex(data));      // via fabriek: DI ruimt hem op
builder.Services.AddSingleton(sp => new LokaleMeilisearchWorker(instellingenOpslag, data, sp.GetRequiredService<ILogger<LokaleMeilisearchWorker>>()));
builder.Services.AddHostedService(sp => sp.GetRequiredService<LokaleMeilisearchWorker>());
builder.Services.AddSingleton(sp => new MeilisearchZoeker(sp.GetRequiredService<SpotIndex>(), instellingenOpslag,
    sp.GetRequiredService<ILogger<MeilisearchZoeker>>(), sp.GetRequiredService<LokaleMeilisearchWorker>()));
builder.Services.AddHostedService(sp => sp.GetRequiredService<MeilisearchZoeker>());
builder.Services.AddPlanner(data, builder.Configuration.GetValue("SpotSyncMinuten", 1) > 0);
builder.Services.AddSingleton(sp => new AfbeeldingCache(Path.Combine(data, "afbeeldingen"), () => sp.GetRequiredService<Verbindingen>().Overzicht,
    () => sp.GetRequiredService<Verbindingen>().Sync, () => ReelStreamer.Core.Downloaden.Programma.Zoek(["ffmpeg"], [])));
builder.Services.AddSingleton(sp => new SpotSync(sp.GetRequiredService<SpotIndex>(), () => sp.GetRequiredService<Verbindingen>().Overzicht,
    periode: () => (true, sp.GetRequiredService<InstellingenOpslag>().LeesInstellingen().AchtergrondOfStandaard.PeriodeDagen)));
builder.Services.AddSingleton(sp => new SpotVoorlader(sp.GetRequiredService<SpotIndex>(), sp.GetRequiredService<AfbeeldingCache>(),
    () => sp.GetRequiredService<Verbindingen>().Overzicht, () => sp.GetRequiredService<Verbindingen>().Sync));

builder.Services.AddSingleton(sp => new PakketLezer(sp.GetRequiredService<SpotIndex>(), sp.GetRequiredService<SpotVoorlader>(), sp.GetRequiredService<StreamSessies>(),
    sp.GetRequiredService<BekendeWachtwoorden>(), () => sp.GetRequiredService<Verbindingen>().Sync));
builder.Services.AddSingleton(sp => new ReelStreamer.Core.Metadata.Tmdb(data, () => sp.GetRequiredService<InstellingenOpslag>().LeesGeheimen().TmdbSleutel,
    () => sp.GetRequiredService<InstellingenOpslag>().LeesInstellingen().MetadataOfStandaard.Taal));
builder.Services.AddSingleton(sp => new MdbListRatings(data, () => sp.GetRequiredService<InstellingenOpslag>().LeesGeheimen().CijferSleutel));
builder.Services.AddSingleton<ISteamApi>(_ => new SteamApi(data));
builder.Services.AddSingleton(_ => new ReelStreamer.Core.Controle.Beschikbaarheid(data));
builder.Services.AddSingleton(sp => new CentraleBlacklist(sp.GetRequiredService<SpotIndex>()));
builder.Services.AddSingleton(_ => new PluginInstellingen(data));
builder.Services.AddSingleton<VolledigeExport>(sp => new VolledigeExport(sp.GetRequiredService<InstellingenOpslag>(), sp.GetRequiredService<PluginInstellingen>(), sp.GetRequiredService<SpotIndex>()));
builder.Services.AddSingleton(sp => new PluginBeheer(data, () =>
{
    // Adres waarop plugins de kern bereiken: altijd via loopback.
    var a = sp.GetRequiredService<Microsoft.AspNetCore.Hosting.Server.IServer>().Features.Get<Microsoft.AspNetCore.Hosting.Server.Features.IServerAddressesFeature>()?.Addresses.FirstOrDefault() ?? "http://127.0.0.1:8100";
    return a.Replace("0.0.0.0", "127.0.0.1").Replace("[::]", "127.0.0.1").Replace("://+", "://127.0.0.1").Replace("://*", "://127.0.0.1");
}, (tekst, fout) => sp.GetRequiredService<ILogger<PluginBeheer>>().LogError(fout, "{PluginFout}", tekst)));
builder.Services.AddSingleton(sp => new PluginUpdates(data, Path.Combine(AppContext.BaseDirectory, "plugins"), sp.GetRequiredService<PluginBeheer>()));
builder.Services.AddOpruimen();
builder.Services.AddSingleton(sp => new ProxyBeheer(data, builder.Configuration["VertrouwdeProxies"], sp.GetRequiredService<ILoggerFactory>(),
    beschermd: new DevLogin(builder.Configuration["DevLogin"]).Bevat));
var app = builder.Build();
var serverVersie = typeof(Program).Assembly.GetName().Version ?? new Version(0, 0);
app.Logger.LogInformation("ReelStreamer-server versie {Versie} gestart", serverVersie);
var accountsVereist = builder.Configuration.GetValue<bool>("AccountsVereist");
app.MapOpenApi("/api/openapi.json");
var startupUsers = app.Services.GetRequiredService<GebruikersOpslag>();
if (startupUsers.LeesInstelcodeVoorConsole() is { } installatiecode)
    app.Logger.LogWarning("Eerste inrichting open. Eenmalige installatiecode: {Installatiecode}", installatiecode);

var devLogin = new DevLogin(app.Configuration["DevLogin"]);
if (devLogin.Aan) app.Logger.LogWarning("DevLogin staat aan: opgegeven IP-adressen zijn zonder wachtwoord beheerder.");

app.Use(app.Services.GetRequiredService<ProxyBeheer>().Koppel); // eerst: de rest rekent met het echte adres
app.MapToegangMiddleware(data, devLogin);
app.MapPlatformMiddleware();
app.MapSnelheid();
app.MapTranscode();
app.MapKernDownloads();
app.MapMeilisearchAantallen();
app.MapOpruimen();
app.MapSeries();
app.MapMeldingenRoutes();
app.MapAanmeldRoutes(data, accountsVereist);
app.MapIkRoutes(data);
app.MapWebclientRoutes();
app.MapAchtergrondtaken();
app.MapBeheerRoutes(data);
app.MapExportRoutes(data);
app.MapKernRoutes();
app.MapPluginProxyRoutes(data);
app.MapMeldingInstellingenRoutes();
app.MapBronInstellingenRoutes(data);
app.MapFilminfoRoutes();
app.MapPosterRoutes();
app.MapPlannerRoutes();
app.MapPersoonRoutes();
app.MapBibliotheekRoutes();
app.MapAlgemeenInstellingenRoutes();
app.MapProxyRoutes();
app.MapSpotRoutes();
app.MapSpotDetailRoutes();
app.MapNzbRoutes();
app.MapSabnzbdRoutes();
app.MapOndertitelRoutes(ffprobe, ffmpegOndertitels);
app.MapStreamRoutes();
app.MapDownloadRoutes();
app.Run();

public partial class Program;
