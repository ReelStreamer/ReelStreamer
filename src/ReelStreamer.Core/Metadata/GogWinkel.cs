using System.Collections.Concurrent;
using System.Globalization;
using System.Text.Json;

namespace ReelStreamer.Core.Metadata;

/// <summary>Zoekt een spel in de GOG-winkel (geen sleutel nodig): voor wat Steam niet kent.</summary>
public sealed class GogWinkel(HttpClient http)
{
    private readonly ConcurrentDictionary<string, long?> bekend = new(StringComparer.Ordinal);

    public async Task<long?> ZoekAsync(string naam, CancellationToken ct = default)
    {
        var gezocht = SteamWinkel.Kaal(naam);
        if (gezocht.Length is 0 or > 200) return null;
        if (bekend.TryGetValue(gezocht, out var id)) return id;
        var adres = "https://catalog.gog.com/v1/catalog?limit=10&productType=in%3Agame%2Cpack&query=" + Uri.EscapeDataString("like:" + gezocht);
        using var r = await http.GetAsync(adres, ct).ConfigureAwait(false);
        r.EnsureSuccessStatusCode();
        using var d = JsonDocument.Parse(await r.Content.ReadAsStringAsync(ct).ConfigureAwait(false));
        id = d.RootElement.TryGetProperty("products", out var lijst)
            ? lijst.EnumerateArray().Where(p => SteamWinkel.Kaal(p.GetProperty("title").GetString() ?? "") == gezocht)
                .Select(p => long.TryParse(p.GetProperty("id").GetString(), CultureInfo.InvariantCulture, out var n) ? n : (long?)null).FirstOrDefault()
            : null;
        if (bekend.Count > 20_000) bekend.Clear();
        return bekend[gezocht] = id;
    }
}
