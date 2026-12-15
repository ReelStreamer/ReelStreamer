using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using ReelStreamer.Plugins.Ondertitels;
using ReelStreamer.PluginSdk;

// Plugin "ondertitels" (5.6). Bereikbaar via de kern als /api/plugin/ondertitels/…
//   GET /zoek?titel=&jaar=&seizoen=&aflevering=&imdb=&tmdb=&release=&hash=  → Gevonden[] (beste eerst)
//   GET /ondertitel/{id}                              → text/vtt
var builder = Plugin.Bouwer(args);
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.TypeInfoResolverChain.Insert(0, OndertitelJson.Default));
var app = builder.Build().MetHealth();
var kern = app.Services.GetRequiredService<Kern>();

// Instellingen kort onthouden (wijzigingen in het pluginscherm zijn binnen een minuut actief).
Dictionary<string, JsonElement> instellingen = [];
var gelezen = DateTime.MinValue;
async Task Lees()
{
    if (DateTime.UtcNow - gelezen > TimeSpan.FromMinutes(1)) { instellingen = await kern.InstellingenAsync(); gelezen = DateTime.UtcNow; }
}
string? Tekst(string k) => instellingen.TryGetValue(k, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() : null;
bool Aan(string k) => instellingen.TryGetValue(k, out var v) && (v.ValueKind == JsonValueKind.True || v.ValueKind == JsonValueKind.String && string.Equals(v.GetString(), "true", StringComparison.OrdinalIgnoreCase));
List<string> Lijst(string k, string standaard) => (Tekst(k) is { Length: > 0 } t ? t : standaard)
    .Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Select(x => x.ToLowerInvariant()).Distinct().Take(5).ToList();

var http = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
var cache = Path.Combine(kern.DataMap, "cache");
var zoeker = new Zoeker(
[
    new OpenSubtitles(http, cache, () => Tekst("opensubtitlesSleutel")),
    new Subdl(http, cache, () => Tekst("subdlSleutel")),
    new SubSource(http, cache, () => Tekst("subsourceSleutel")),
    new Bazarr(http, cache, () => Tekst("bazarrUrl"), () => Tekst("bazarrApiSleutel"), () => Aan("bazarrAan")),
]);

var archief = new OndertitelArchief(Path.Combine(kern.DataMap, "bewaard"));
app.MapGet("/beschikbaar", () => Results.Ok());

app.MapGet("/zoek", async (string titel, int? jaar, int? seizoen, int? aflevering, string? imdb, int? tmdb, string? release, string? hash, int? tvdb, string? talen, CancellationToken ct) =>
{
    if (string.IsNullOrWhiteSpace(titel) || titel.Length > 200) return Results.BadRequest();
    await Lees();
    var voorkeurstalen = (string.IsNullOrWhiteSpace(talen) ? Lijst("talen", "nl,en") : talen.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Select(t => t.ToLowerInvariant()).Distinct().Take(5).ToList())
        .Where(t => t.Length is 2 or 5 && t.All(c => char.IsAsciiLetter(c) || c == '-')).ToList();
    if (voorkeurstalen.Count == 0) voorkeurstalen = Lijst("talen", "nl,en");
    var volgorde = Lijst("volgorde", "opensubtitles,subdl,subsource,bazarr");
    var vraag = new Zoekvraag(titel, jaar, seizoen, aflevering, imdb, tmdb, release, hash, tvdb);
    var bewaard = archief.Lees(vraag, voorkeurstalen);
    var zelfde = bewaard.Where(x => x.ZelfdeRelease).Select(x => x.G).ToList();
    if (zelfde.Count > 0) return Results.Ok(zelfde);
    try
    {
        var lijst = await zoeker.ZoekAsync(vraag, voorkeurstalen, volgorde, ct);
        archief.Onthoud(vraag, lijst);
        return Results.Ok(lijst.Concat(bewaard.Select(x => x.G)).ToList());
    }
    catch (BronFout e) { return bewaard.Count > 0 ? Results.Ok(bewaard.Select(x => x.G).ToList()) : Results.Problem(e.Message, statusCode: e.Status); }
});

app.MapGet("/test", async (string bron, CancellationToken ct) =>
{
    gelezen = DateTime.MinValue; // net opgeslagen sleutels meteen gebruiken
    await Lees();
    try { return Results.Ok(new Uitslag(await zoeker.TestAsync(bron, ct))); }
    catch (BronFout e) { return Results.Json(new Uitslag(e.Message), OndertitelJson.Default.Uitslag, statusCode: e.Status); }
});

app.MapGet("/ondertitel/{id}", async (string id, CancellationToken ct) =>
{
    if (archief.Haal(id) is { } bewaardeVtt) return Results.Text(bewaardeVtt, "text/vtt; charset=utf-8");
    await Lees();
    try
    {
        if (await zoeker.HaalAsync(id, ct) is not { } vtt) return Results.NotFound();
        try { archief.Bewaar(id, vtt); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { } // afspelen gaat voor
        return Results.Text(vtt, "text/vtt; charset=utf-8");
    }
    catch (BronFout e) { return Results.Problem(e.Message, statusCode: e.Status); }
    catch (HttpRequestException) { return Results.Problem("Ondertitel ophalen mislukt.", statusCode: 502); }
});

app.Run();

public sealed record Uitslag(string Melding);
