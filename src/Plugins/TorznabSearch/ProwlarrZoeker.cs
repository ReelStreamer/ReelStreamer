using System.Globalization;
using System.Net;
using System.Text.Json;

static class ProwlarrZoeker
{
    public static async Task<BronUitslag> ZoekAsync(HttpClient http, TorznabBron bron, string tekst, CancellationToken ct)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(60));
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Get, ZoekUrl(bron.Url!, bron.Sleutel, tekst));
            request.Headers.UserAgent.ParseAdd("TorznabSearch/ReelStreamer");
            using var response = await http.SendAsync(request, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
            if (response.StatusCode is HttpStatusCode.Unauthorized or HttpStatusCode.Forbidden)
                return new BronUitslag(bron.Naam, [], "Prowlarr weigerde toegang. Controleer de API-sleutel.");
            if (response.StatusCode != HttpStatusCode.OK)
                return new BronUitslag(bron.Naam, [], $"Prowlarr antwoordde met HTTP {(int)response.StatusCode}.");
            await using var stream = await response.Content.ReadAsStreamAsync(timeout.Token);
            using var json = await JsonDocument.ParseAsync(stream, cancellationToken: timeout.Token);
            if (json.RootElement.ValueKind != JsonValueKind.Array)
                return new BronUitslag(bron.Naam, [], "Prowlarr gaf geen geldige resultatenlijst terug.");
            var resultaten = json.RootElement.EnumerateArray().Select(LeesTreffer).Where(x => x is not null).Cast<TorznabTreffer>().Take(100).ToArray();
            return new BronUitslag(bron.Naam, resultaten, null);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return new BronUitslag(bron.Naam, [], "Prowlarr antwoordde niet binnen 60 seconden. Controleer de ingeschakelde indexers in Prowlarr.");
        }
        catch (Exception e) when (e is HttpRequestException or JsonException or IOException)
        {
            return new BronUitslag(bron.Naam, [], "Prowlarr is niet bereikbaar of gaf een ongeldig antwoord.");
        }
    }

    private static Uri ZoekUrl(Uri basis, string sleutel, string tekst)
    {
        var builder = new UriBuilder(basis) { Path = basis.AbsolutePath.TrimEnd('/') + "/api/v1/search" };
        var query = System.Web.HttpUtility.ParseQueryString(builder.Query);
        query["apikey"] = sleutel;
        query["query"] = tekst;
        query["type"] = "search";
        query["limit"] = "100";
        builder.Query = query.ToString();
        return builder.Uri;
    }

    private static TorznabTreffer? LeesTreffer(JsonElement item)
    {
        if (item.ValueKind != JsonValueKind.Object) return null;

        var magnet = Tekst(item, "magnetUrl");
        var hash = Tekst(item, "infoHash");
        var protocol = Tekst(item, "protocol");
        var protocolNummer = Getal(item, "protocol");
        if (protocol is not null && !protocol.Equals("torrent", StringComparison.OrdinalIgnoreCase)) return null;
        if (protocolNummer is > 0 and not 2) return null;
        if (protocol is null && protocolNummer is null && magnet is null && hash is null) return null;

        var download = magnet ?? Tekst(item, "downloadUrl");
        if (string.IsNullOrWhiteSpace(download)) download = MaakMagnet(hash);
        if (string.IsNullOrWhiteSpace(download) || !Uri.TryCreate(download, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https" or "magnet")) return null;

        var titel = Tekst(item, "title");
        if (string.IsNullOrWhiteSpace(titel)) return null;
        var bron = Tekst(item, "indexer") ?? "Prowlarr";
        var id = Tekst(item, "guid") ?? hash ?? download;
        var imdbNr = Getal(item, "imdbId");
        var imdb = imdbNr is > 0 ? "tt" + imdbNr.Value.ToString("D7", CultureInfo.InvariantCulture) : null;
        var tmdb = Getal(item, "tmdbId");
        var seeders = HeelGetal(item, "seeders");
        var leechers = HeelGetal(item, "leechers");
        var grootte = Getal(item, "size");
        var datum = DateTimeOffset.TryParse(Tekst(item, "publishDate"), CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var parsed) ? parsed : (DateTimeOffset?)null;
        var soort = Soort(item);
        return new TorznabTreffer(id, titel.Trim(), bron, uri.ToString(), magnet, grootte, seeders, leechers, Tekst(item, "infoUrl"), datum, imdb, tmdb, soort);
    }

    private static string? Soort(JsonElement item)
    {
        if (!item.TryGetProperty("categories", out var categories) || categories.ValueKind != JsonValueKind.Array) return null;
        foreach (var category in categories.EnumerateArray())
        {
            var id = Getal(category, "id");
            if (id is >= 2000 and < 3000) return "film";
            if (id is >= 5000 and < 6000) return "serie";
        }
        return null;
    }

    private static string? MaakMagnet(string? hash)
    {
        if (hash is not { Length: 40 or 64 } || !hash.All(Uri.IsHexDigit)) return null;
        return hash.Length == 40 ? $"magnet:?xt=urn:btih:{hash}" : $"magnet:?xt=urn:btmh:1220{hash}";
    }

    private static string? Tekst(JsonElement item, string naam)
        => item.TryGetProperty(naam, out var value) && value.ValueKind == JsonValueKind.String ? value.GetString() : null;

    private static long? Getal(JsonElement item, string naam)
        => item.ValueKind == JsonValueKind.Object && item.TryGetProperty(naam, out var value)
            && value.ValueKind == JsonValueKind.Number && value.TryGetInt64(out var number) && number > 0 ? number : null;

    private static int? HeelGetal(JsonElement item, string naam)
        => item.TryGetProperty(naam, out var value) && value.ValueKind == JsonValueKind.Number
            && value.TryGetInt32(out var number) && number >= 0 ? number : null;
}
