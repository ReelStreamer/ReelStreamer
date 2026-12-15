using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;
using System.Text.Json.Serialization;
using MonoTorrent;
using MonoTorrent.Client;
using MonoTorrent.Streaming;
using ReelStreamer.PluginSdk;

var builder = Plugin.Bouwer(args);
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.TypeInfoResolverChain.Insert(0, TorrentJson.Default));
builder.Services.AddSingleton<TorrentBron>();
builder.Services.AddSingleton<TorrentEngine>();
var app = builder.Build().MetHealth();
app.MapGet("/beschikbaar", () => Results.Ok());
app.MapPost("/toevoegen", async (VoegToeVraag vraag, TorrentEngine engine, TorrentBron bron, CancellationToken ct) =>
{
    if (vraag.Link is not { Length: > 0 and <= 4096 } ||
        (!vraag.Link.StartsWith("magnet:", StringComparison.OrdinalIgnoreCase) &&
         (!Uri.TryCreate(vraag.Link, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https") || uri.UserInfo.Length > 0)))
        return Results.BadRequest(new FoutAntwoord("Gebruik een geldige magnetlink of http(s)-link naar een torrentbestand."));
    if (Uri.TryCreate(vraag.Link, UriKind.Absolute, out var download) &&
        download.Scheme is "http" or "https" && !await bron.IsToegestaanAsync(download, ct))
        return Results.Json(new FoutAntwoord("Stel het basisadres van de torrentbron in bij TorrReelStreamer in Pluginbeheer."), TorrentJson.Default.FoutAntwoord, statusCode: 403);
    try { return Results.Ok(await engine.VoegToeAsync(vraag.Link, ct)); }
    catch (TimeoutException) { return Results.Json(new FoutAntwoord("Ophalen van het torrentbestand duurde te lang."), TorrentJson.Default.FoutAntwoord, statusCode: 502); }
    catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Results.Json(new FoutAntwoord("Torrentmetadata kwam niet op tijd binnen."), TorrentJson.Default.FoutAntwoord, statusCode: 504); }
    catch (HttpRequestException) { return Results.Json(new FoutAntwoord("Het torrentbestand kon niet worden opgehaald."), TorrentJson.Default.FoutAntwoord, statusCode: 502); }
    catch (FormatException) { return Results.BadRequest(new FoutAntwoord("De magnetlink is ongeldig.")); }
    catch (InvalidDataException) { return Results.BadRequest(new FoutAntwoord("De URL bevat geen geldig torrentbestand.")); }
});
app.MapPost("/stop/{hash}", async (string hash, TorrentEngine engine) =>
    await engine.StopAsync(hash) ? Results.NoContent() : Results.NotFound());
app.MapGet("/bestanden/{hash}", (string hash, TorrentEngine engine) =>
    engine.Zoek(hash) is { } torrent ? Results.Json(engine.Info(torrent), TorrentJson.Default.TorrentInfo) : Results.NotFound());
app.MapGet("/stream/{hash}/{index:int}", (string hash, int index, HttpContext ctx, TorrentEngine engine) => engine.StreamAsync(hash, index, ctx));
app.Lifetime.ApplicationStopping.Register(() => app.Services.GetRequiredService<TorrentEngine>().Dispose());
app.Run();

sealed class TorrentEngine : IDisposable
{
    private readonly ConcurrentDictionary<string, TorrentManager> torrents = new(StringComparer.OrdinalIgnoreCase);
    private readonly ClientEngine engine;
    private readonly TorrentBron bron;
    private readonly string downloadMap;
    private readonly int metadataTimeout;

    public TorrentEngine(Kern kern, TorrentBron bron)
    {
        this.bron = bron;
        Directory.CreateDirectory(kern.DataMap);
        downloadMap = Path.Combine(kern.DataMap, "media");
        Directory.CreateDirectory(downloadMap);
        var cacheMap = Path.Combine(kern.DataMap, "cache");
        Directory.CreateDirectory(cacheMap);
        var engineSettings = new EngineSettingsBuilder { CacheDirectory = cacheMap, AllowPortForwarding = false, AutoSaveLoadDhtCache = true, AutoSaveLoadMagnetLinkMetadata = true, AutoSaveLoadFastResume = true }.ToSettings();
        engine = new ClientEngine(engineSettings);
        var settings = kern.InstellingenAsync().GetAwaiter().GetResult();
        metadataTimeout = settings.TryGetValue("maximaleMetadataWachttijd", out var waarde) && waarde.TryGetInt32(out var seconden) ? Math.Clamp(seconden, 10, 180) : 60;
    }

    public async Task<TorrentInfo> VoegToeAsync(string link, CancellationToken ct)
    {
        (Torrent? geladenTorrent, MagnetLink? magnet) = link.StartsWith("magnet:", StringComparison.OrdinalIgnoreCase)
            ? (null, MagnetLink.Parse(link))
            : await bron.LaadAsync(new Uri(link), ct);
        var hash = magnet?.InfoHashes.V1OrV2.ToHex() ?? geladenTorrent!.InfoHashes.V1OrV2.ToHex();
        if (torrents.TryGetValue(hash, out var bestaand)) return Info(bestaand);
        var manager = magnet is not null
            ? await engine.AddStreamingAsync(magnet, downloadMap)
            : await engine.AddStreamingAsync(geladenTorrent!, downloadMap);
        if (!torrents.TryAdd(hash, manager))
        {
            await engine.RemoveAsync(manager, RemoveMode.KeepAllData);
            return Info(torrents[hash]);
        }
        try
        {
            await manager.StartAsync();
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(metadataTimeout));
            await manager.WaitForMetadataAsync(timeout.Token);
        }
        catch
        {
            torrents.TryRemove(hash, out _);
            await manager.StopAsync();
            await engine.RemoveAsync(manager, RemoveMode.KeepAllData);
            throw;
        }
        return Info(manager);
    }

    public TorrentManager? Zoek(string hash) => torrents.TryGetValue(hash, out var torrent) ? torrent : null;

    public async Task<bool> StopAsync(string hash)
    {
        if (!torrents.TryRemove(hash, out var manager)) return false;
        await manager.StopAsync();
        await engine.RemoveAsync(manager, RemoveMode.KeepAllData);
        return true;
    }

    public TorrentInfo Info(TorrentManager manager) => new(
        manager.InfoHashes.V1OrV2.ToHex(), manager.Torrent?.Name ?? manager.MagnetLink.Name ?? "Torrent",
        manager.Files.Select((f, index) => new TorrentBestand(index, f.Path, f.Length, Type(f.Path))).ToArray());

    public async Task StreamAsync(string hash, int index, HttpContext context)
    {
        var manager = Zoek(hash);
        if (manager is null || index < 0 || index >= manager.Files.Count) { context.Response.StatusCode = 404; return; }
        try
        {
            var file = manager.Files[index];
            var stream = await manager.StreamProvider!.CreateStreamAsync(file, prebuffer: false, context.RequestAborted);
            await using (stream)
            {
                var (start, end, partial) = Bereik(context.Request.Headers.Range, stream.Length);
                if (start < 0) { context.Response.StatusCode = 416; context.Response.Headers.ContentRange = $"bytes */{stream.Length}"; return; }
                stream.Seek(start, SeekOrigin.Begin);
                context.Response.StatusCode = partial ? StatusCodes.Status206PartialContent : StatusCodes.Status200OK;
                context.Response.ContentType = Type(file.Path);
                context.Response.Headers.AcceptRanges = "bytes";
                context.Response.ContentLength = end - start + 1;
                if (partial) context.Response.Headers.ContentRange = $"bytes {start}-{end}/{stream.Length}";
                var buffer = new byte[64 * 1024];
                var resterend = end - start + 1;
                while (resterend > 0)
                {
                    var gelezen = await stream.ReadAsync(buffer.AsMemory(0, (int)Math.Min(buffer.Length, resterend)), context.RequestAborted);
                    if (gelezen == 0) break;
                    await context.Response.Body.WriteAsync(buffer.AsMemory(0, gelezen), context.RequestAborted);
                    resterend -= gelezen;
                }
            }
        }
        catch (OperationCanceledException) when (context.RequestAborted.IsCancellationRequested) { }
        catch (Exception e) when (e is IOException or InvalidOperationException)
        {
            if (!context.Response.HasStarted) context.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
        }
    }

    private static (long Start, long End, bool Partial) Bereik(string? header, long lengte)
    {
        if (string.IsNullOrWhiteSpace(header)) return (0, lengte - 1, false);
        if (!header.StartsWith("bytes=", StringComparison.OrdinalIgnoreCase) || header.Contains(',')) return (0, lengte - 1, false);
        var delen = header[6..].Split('-', 2);
        if (delen.Length != 2) return (-1, -1, true);
        if (delen[0].Length == 0 && long.TryParse(delen[1], NumberStyles.None, CultureInfo.InvariantCulture, out var achter) && achter > 0)
            return (Math.Max(0, lengte - achter), lengte - 1, true);
        if (!long.TryParse(delen[0], NumberStyles.None, CultureInfo.InvariantCulture, out var start) || start < 0 || start >= lengte) return (-1, -1, true);
        var eind = delen[1].Length > 0 && long.TryParse(delen[1], NumberStyles.None, CultureInfo.InvariantCulture, out var gevraagd) ? Math.Min(gevraagd, lengte - 1) : lengte - 1;
        return eind < start ? (-1, -1, true) : (start, eind, true);
    }

    private static string Type(string pad) => Path.GetExtension(pad).ToLowerInvariant() switch
    {
        ".mp4" or ".m4v" => "video/mp4", ".mkv" => "video/x-matroska", ".webm" => "video/webm", ".mp3" => "audio/mpeg", ".m4a" => "audio/mp4", ".flac" => "audio/flac", _ => "application/octet-stream"
    };

    public void Dispose() => engine.Dispose();
}

sealed record VoegToeVraag(string Link);
sealed record TorrentBestand(int Index, string Naam, long Grootte, string ContentType);
sealed record TorrentInfo(string Hash, string Titel, IReadOnlyList<TorrentBestand> Bestanden);
sealed record FoutAntwoord(string Melding);

[JsonSourceGenerationOptions(JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(VoegToeVraag))]
[JsonSerializable(typeof(TorrentBestand))]
[JsonSerializable(typeof(TorrentBestand[]))]
[JsonSerializable(typeof(TorrentInfo))]
[JsonSerializable(typeof(FoutAntwoord))]
internal sealed partial class TorrentJson : JsonSerializerContext;
