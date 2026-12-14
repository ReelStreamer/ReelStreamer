using System.Collections.Concurrent;
using System.Text.Json;
using System.Text.RegularExpressions;

namespace ReelStreamer.Core.Metadata;

/// <summary>Zoekt een spel in de Steam-winkel (geen sleutel nodig). De oude applijst van Steam bestaat niet meer.</summary>
public sealed partial class SteamWinkel(HttpClient http)
{
    private readonly ConcurrentDictionary<string, int?> bekend = new(StringComparer.Ordinal);

    [GeneratedRegex(@"\b(?:v\.?\d|build\s?\d|update|repack|fitgirl|dodi|multi\d*|gog|portable|crack(?:fix)?|incl\b|early access|deluxe|ultimate|goty|complete edition|(?:19[89]\d|20[0-2]\d)\b).*$|-[A-Za-z0-9]+$|[\[(].*$", RegexOptions.IgnoreCase)]
    private static partial Regex Staart();

    /// <summary>"Hades.II.v1.0-TENOKE" wordt "Hades II".</summary>
    public static string SpelNaam(string titel)
    {
        var tekst = titel.Replace('.', ' ').Replace('_', ' ').Trim();
        var kort = Staart().Replace(tekst, "").Trim(' ', '-', ':');
        return kort.Length > 1 ? kort : tekst;
    }

    internal static string Kaal(string s) => string.Join(' ', new string(s.ToLowerInvariant().Select(c => char.IsLetterOrDigit(c) ? c : ' ').ToArray())
        .Split(' ', StringSplitOptions.RemoveEmptyEntries));

    /// <summary>Het Steam-nummer bij precies deze naam; null als de winkel die niet (eenduidig) kent.</summary>
    public async Task<int?> ZoekAsync(string naam, CancellationToken ct = default)
    {
        var gezocht = Kaal(naam);
        if (gezocht.Length is 0 or > 200) return null;
        if (bekend.TryGetValue(gezocht, out var id)) return id;
        using var r = await http.GetAsync("https://store.steampowered.com/api/storesearch/?cc=nl&l=english&term=" + Uri.EscapeDataString(gezocht), ct).ConfigureAwait(false);
        if (!r.IsSuccessStatusCode) throw new SteamApiFout("Steam is niet bereikbaar.", r.StatusCode);
        using var d = JsonDocument.Parse(await r.Content.ReadAsStringAsync(ct).ConfigureAwait(false));
        id = d.RootElement.TryGetProperty("items", out var items)
            ? items.EnumerateArray().Where(i => Kaal(i.GetProperty("name").GetString() ?? "") == gezocht).Select(i => (int?)i.GetProperty("id").GetInt32()).FirstOrDefault()
            : null;
        if (bekend.Count > 20_000) bekend.Clear();
        return bekend[gezocht] = id;
    }
}
