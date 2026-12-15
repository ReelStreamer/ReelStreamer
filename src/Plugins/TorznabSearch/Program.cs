using System.Globalization;
using System.Net;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Xml;
using ReelStreamer.PluginSdk;

var builder = Plugin.Bouwer(args);
builder.Services.ConfigureHttpJsonOptions(o => o.SerializerOptions.TypeInfoResolverChain.Insert(0, TorznabJson.Default));
var app = builder.Build().MetHealth();
var kern = app.Services.GetRequiredService<Kern>();
using var http = new HttpClient(new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false }) { Timeout = TimeSpan.FromSeconds(18) };

app.MapGet("/beschikbaar", () => Results.Ok());
app.MapGet("/metadata", async (string? tekst, CancellationToken ct) =>
{
    if (!kern.Gekoppeld || tekst?.Trim() is not { Length: >= 2 and <= 200 } zoekterm)
        return Results.NoContent();
    try { return Results.Json(await kern.GetAsync($"tmdb/zoeken?tekst={Uri.EscapeDataString(zoekterm)}", ct), TorznabJson.Default.JsonElement); }
    catch (HttpRequestException) { return Results.NoContent(); }
});
app.MapGet("/", () => Results.Content("TorznabSearch werkt via de ReelStreamer-zoekpagina.", "text/plain; charset=utf-8"));
app.MapGet("/zoeken", async (string? tekst, CancellationToken ct) =>
{
    tekst = tekst?.Trim();
    if (tekst is not { Length: >= 2 and <= 200 }) return Results.BadRequest(new ZoekAntwoord([], ["Vul minimaal 2 tekens in."]));

    var instellingen = await kern.InstellingenAsync(ct);
    var bronnen = Enumerable.Range(1, 5).Select(n => LeesBron(instellingen, n)).Where(x => x is not null).Cast<TorznabBron>().ToArray();
    if (bronnen.Length == 0) return Results.Ok(new ZoekAntwoord([], ["Stel eerst één of meer Torznab-bronnen in bij Pluginbeheer."]));

    var resultaten = await Task.WhenAll(bronnen.Select(b => ZoekBronAsync(http, b, tekst, ct)));
    var fouten = resultaten.Where(x => x.Fout is not null).Select(x => $"{x.Naam}: {x.Fout}").ToArray();
    var items = resultaten.SelectMany(x => x.Resultaten)
        .DistinctBy(x => x.DownloadUrl, StringComparer.OrdinalIgnoreCase)
        .OrderByDescending(x => x.Seeders ?? -1).ThenBy(x => x.Titel, StringComparer.OrdinalIgnoreCase)
        .Take(100).ToArray();
    return Results.Ok(new ZoekAntwoord(items, fouten));
});
app.MapPost("/test/{nummer:int}", async (int nummer, CancellationToken ct) =>
{
    if (nummer is < 1 or > 5) return Results.NotFound();
    var instellingen = await kern.InstellingenAsync(ct);
    var bron = LeesBron(instellingen, nummer);
    if (bron is null) return Results.Ok(new VerbindingTest(false, "Vul de URL en API-sleutel in en sla de bron op."));
    var uitslag = await ZoekBronAsync(http, bron, "test", ct);
    return Results.Ok(new VerbindingTest(uitslag.Fout is null, uitslag.Fout ?? $"Verbinding werkt; {uitslag.Resultaten.Count} resultaten ontvangen."));
});

app.Run();

static TorznabBron? LeesBron(Dictionary<string, System.Text.Json.JsonElement> instellingen, int nummer)
{
    string Waarde(string sleutel) => instellingen.TryGetValue($"bron{nummer}{sleutel}", out var v) && v.ValueKind == System.Text.Json.JsonValueKind.String ? v.GetString()?.Trim() ?? "" : "";
    var url = Waarde("Url");
    var sleutel = Waarde("Sleutel");
    if (url.Length == 0 || sleutel.Length == 0) return null;
    var naam = Waarde("Naam");
    return Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https"
        ? new TorznabBron(naam.Length == 0 ? $"Bron {nummer}" : naam, uri, sleutel)
        : new TorznabBron(naam.Length == 0 ? $"Bron {nummer}" : naam, null, "");
}

static async Task<BronUitslag> ZoekBronAsync(HttpClient http, TorznabBron bron, string tekst, CancellationToken ct)
{
    if (bron.Url is null) return new BronUitslag(bron.Naam, [], "De Torznab-URL is ongeldig.");
    try
    {
        var uri = MaakZoekUrl(bron.Url, bron.Sleutel, tekst);
        using var request = new HttpRequestMessage(HttpMethod.Get, uri);
        request.Headers.UserAgent.ParseAdd("TorznabSearch/ReelStreamer");
        using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, ct);
        if (response.StatusCode != HttpStatusCode.OK) return new BronUitslag(bron.Naam, [], $"Indexer antwoordde met HTTP {(int)response.StatusCode}.");
        await using var stream = await response.Content.ReadAsStreamAsync(ct);
        var items = await LeesFeedAsync(stream, bron.Naam, ct);
        return new BronUitslag(bron.Naam, items, null);
    }
    catch (Exception e) when (e is HttpRequestException or TaskCanceledException or XmlException or InvalidOperationException or IOException)
    {
        return new BronUitslag(bron.Naam, [], e is TaskCanceledException ? "Zoeken duurde te lang." : "Indexer is niet bereikbaar of gaf een ongeldig antwoord.");
    }
}

static Uri MaakZoekUrl(Uri basis, string sleutel, string tekst)
{
    var builder = new UriBuilder(basis);
    if (!builder.Path.TrimEnd('/').EndsWith("/api", StringComparison.OrdinalIgnoreCase)) builder.Path = builder.Path.TrimEnd('/') + "/api";
    var query = System.Web.HttpUtility.ParseQueryString(builder.Query);
    query["apikey"] = sleutel;
    query["t"] = "search";
    query["q"] = tekst;
    builder.Query = query.ToString();
    return builder.Uri;
}

static async Task<IReadOnlyList<TorznabTreffer>> LeesFeedAsync(Stream stream, string bron, CancellationToken ct)
{
    var resultaten = new List<TorznabTreffer>();
    using var reader = XmlReader.Create(stream, new XmlReaderSettings { Async = true, DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null, MaxCharactersInDocument = 8_000_000 });
    string? titel = null, link = null, guid = null, magnet = null, beschrijving = null, datum = null;
    long? grootte = null;
    int? seeders = null, leechers = null;
    while (await reader.ReadAsync())
    {
        ct.ThrowIfCancellationRequested();
        if (reader.NodeType == XmlNodeType.Element && reader.LocalName == "item")
        {
            titel = link = guid = magnet = beschrijving = datum = null;
            grootte = seeders = leechers = null;
            continue;
        }
        if (reader.NodeType == XmlNodeType.EndElement && reader.LocalName == "item")
        {
            var download = magnet ?? link;
            if (!string.IsNullOrWhiteSpace(titel) && Uri.TryCreate(download, UriKind.Absolute, out var downloadUri) && downloadUri.Scheme is "http" or "https" or "magnet")
                resultaten.Add(new TorznabTreffer(guid ?? download!, titel.Trim(), bron, downloadUri.ToString(), magnet ?? (downloadUri.Scheme == "magnet" ? downloadUri.ToString() : null), grootte, seeders, leechers, beschrijving, ParseDatum(datum)));
            if (resultaten.Count >= 100) break;
            continue;
        }
        if (reader.NodeType == XmlNodeType.Element && reader.LocalName == "attr")
        {
            var naam = reader.GetAttribute("name")?.ToLowerInvariant();
            var waarde = reader.GetAttribute("value");
            if (naam == "magneturl" && Uri.TryCreate(waarde, UriKind.Absolute, out var magnetUri) && magnetUri.Scheme == "magnet") magnet = magnetUri.ToString();
            else if (naam is "seeders" or "peers") seeders = ParseInt(waarde);
            else if (naam is "leechers" or "downloadvol" or "downloadvolume") leechers = ParseInt(waarde);
            else if (naam == "size") grootte = ParseLong(waarde);
            else if (naam is "infohash" or "guid") guid ??= waarde;
            continue;
        }
        if (reader.NodeType == XmlNodeType.Element && reader.LocalName == "error")
            throw new InvalidOperationException("Indexer gaf een Torznab-fout terug.");
        if (reader.NodeType != XmlNodeType.Element) continue;
        switch (reader.LocalName)
        {
            case "title": titel = await reader.ReadElementContentAsStringAsync(); break;
            case "link": link = await reader.ReadElementContentAsStringAsync(); break;
            case "guid": guid = await reader.ReadElementContentAsStringAsync(); break;
            case "description": beschrijving = await reader.ReadElementContentAsStringAsync(); break;
            case "pubDate": datum = await reader.ReadElementContentAsStringAsync(); break;
            case "size": grootte = ParseLong(await reader.ReadElementContentAsStringAsync()); break;
            case "enclosure":
                link ??= reader.GetAttribute("url");
                grootte ??= ParseLong(reader.GetAttribute("length"));
                break;
        }
    }
    return resultaten;
}

static int? ParseInt(string? value) => int.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var n) && n >= 0 ? n : null;
static long? ParseLong(string? value) => long.TryParse(value, NumberStyles.Integer, CultureInfo.InvariantCulture, out var n) && n >= 0 ? n : null;
static DateTimeOffset? ParseDatum(string? value) => DateTimeOffset.TryParse(value, CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var d) ? d : null;

sealed record TorznabBron(string Naam, Uri? Url, string Sleutel);
sealed record BronUitslag(string Naam, IReadOnlyList<TorznabTreffer> Resultaten, string? Fout);
sealed record ZoekAntwoord(IReadOnlyList<TorznabTreffer> Resultaten, IReadOnlyList<string> Fouten);
sealed record TorznabTreffer(string Id, string Titel, string Bron, string DownloadUrl, string? MagnetUrl, long? Grootte, int? Seeders, int? Leechers, string? Beschrijving, DateTimeOffset? Datum);
sealed record VerbindingTest(bool Goed, string Melding);

[JsonSourceGenerationOptions(JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(ZoekAntwoord))]
[JsonSerializable(typeof(TorznabTreffer[]))]
[JsonSerializable(typeof(VerbindingTest))]
[JsonSerializable(typeof(JsonElement))]
internal sealed partial class TorznabJson : JsonSerializerContext;
