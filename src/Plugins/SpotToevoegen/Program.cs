using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using NZBstreamer.PluginSdk;
using NZBstreamer.Plugins.SpotToevoegen;

var builder = Plugin.Bouwer(args);
var app = builder.Build().MetHealth();
var kern = app.Services.GetRequiredService<Kern>();
var bezig = new SemaphoreSlim(1, 1);

IResult Melding(string tekst, int status = 200) => Results.Json(new Antwoord(tekst), PluginJson.Default.Antwoord, statusCode: status);
IResult Bestand(string naam, string type) => Results.File(Path.Combine(AppContext.BaseDirectory, naam), type);

app.MapGet("/beschikbaar", () => Results.Ok());
app.MapGet("/", () => Bestand("formulier.html", "text/html; charset=utf-8"));
app.MapGet("/formulier.js", () => Bestand("formulier.js", "text/javascript; charset=utf-8"));
app.MapGet("/categorieen.json", () => Bestand("categorieen.json", "application/json"));

app.MapPost("/publiceren", async (HttpRequest req, CancellationToken ct) =>
{
    if (!req.HasFormContentType) return Melding("Ongeldige aanvraag.", 400);
    var f = await req.ReadFormAsync(ct);
    if (f["bevestig"] != "ja") return Melding("Bevestig eerst dat je wilt publiceren.", 400);
    string T(string n) => f[n].ToString().Trim();
    var spot = new SpotInvoer(int.TryParse(T("categorie"), out var c) ? c : 0,
        f["sub"].Where(s => !string.IsNullOrEmpty(s)).Select(s => s!).ToList(),
        T("titel"), T("afzender"), T("tag"), T("omschrijving"), T("website"));
    if (spot.Controleer() is { } fout) return Melding(fout, 400);
    if (f.Files["nzb"] is not { Length: > 0 and <= 16 * 1024 * 1024 } bestand) return Melding("Kies een NZB van maximaal 16 MB.", 400);
    using var buffer = new MemoryStream();
    await bestand.CopyToAsync(buffer, ct);
    var nzb = buffer.ToArray();
    if (SpotInvoer.NzbGrootte(nzb) is not { } grootte) return Melding("Dit is geen bruikbare NZB.", 400);

    SpotAfbeelding? afbeelding = null;
    if (f.Files["afbeelding"] is { Length: > 0 } plaatje)
    {
        if (plaatje.Length <= SpotAfbeelding.MaxBytes)
        {
            using var inhoud = new MemoryStream();
            await plaatje.CopyToAsync(inhoud, ct);
            afbeelding = SpotAfbeelding.Lees(inhoud.ToArray());
        }
        if (afbeelding is null) return Melding("Kies een PNG- of JPEG-afbeelding van maximaal 900 kB.", 400);
    }

    var i = await kern.InstellingenAsync(ct);
    string Tekst(string n) => i.TryGetValue(n, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() ?? "" : "";
    var poort = i.TryGetValue("poort", out var p) && p.ValueKind == JsonValueKind.Number ? p.GetInt32() : 563;
    var server = new PlaatsServer(Tekst("host").Trim(), poort, Tekst("gebruiker"), Tekst("wachtwoord"));
    if (server.Host.Length == 0) return Melding("Stel eerst de nieuwsserver in bij de plugininstellingen.", 409);

    if (!await bezig.WaitAsync(0, ct)) return Melding("Er wordt al een spot geplaatst.", 409);
    try
    {
        using var sleutel = SpotSleutel.Laad(kern.DataMap);
        var artikelen = SpotArtikelen.Maak(sleutel, spot, nzb, grootte, DateTimeOffset.UtcNow, afbeelding);
        // Niet de aanvraag volgen: halverwege afbreken laat losse artikelen achter.
        using var limiet = new CancellationTokenSource(TimeSpan.FromMinutes(5));
        await NntpPlaatser.PlaatsAsync(server, artikelen, limiet.Token);
        return Melding($"Geplaatst: <{artikelen[^1].MessageId}>");
    }
    catch (Exception e) when (e is IOException or System.Net.Sockets.SocketException or System.Security.Authentication.AuthenticationException or OperationCanceledException or CryptographicException)
    {
        return Melding(e is IOException ? e.Message : "Publiceren is niet bevestigd. Controleer Spotnet voordat je opnieuw probeert.", 502);
    }
    finally { bezig.Release(); }
});

app.Run();

public sealed record Antwoord(string Melding);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Antwoord))]
internal sealed partial class PluginJson : JsonSerializerContext;
