using System.Collections.Concurrent;
using System.Security.Cryptography;
using System.Text;

namespace ReelStreamer.Plugins.Ondertitels;

/// <summary>
/// Gebruikte ondertitels blijven bij de film of aflevering bewaard, ook als de download is opgeruimd. Van dezelfde
/// release komen ze meteen terug; bij een andere release wordt eerst opnieuw gezocht en staan ze erachter.
/// </summary>
public sealed class OndertitelArchief(string map)
{
    private const string Voorvoegsel = "bw:";
    private readonly ConcurrentDictionary<string, (string Film, string Release, Gevonden G)> gezien = new();

    public static string Film(Zoekvraag v)
        => Hash($"{v.ImdbId ?? (v.TmdbId is { } t ? "tmdb" + t : v.Titel.Trim().ToLowerInvariant() + "|" + v.Jaar)}|{v.Seizoen}|{v.Aflevering}");

    /// <summary>Onthoudt bij welke film een zoekresultaat hoort, zodat het bij ophalen bewaard kan worden.</summary>
    public void Onthoud(Zoekvraag v, IEnumerable<Gevonden> lijst)
    {
        if (gezien.Count > 2000) gezien.Clear();
        foreach (var g in lijst) gezien[g.Id] = (Film(v), v.Release ?? "", g);
    }

    public void Bewaar(string id, string vtt)
    {
        if (!gezien.TryGetValue(id, out var x)) return;
        var doel = Path.Combine(map, x.Film);
        Directory.CreateDirectory(doel);
        var naam = Path.Combine(doel, Hash(id));
        File.WriteAllText(naam + ".vtt", vtt);
        // Regels: taal, release, naam.
        File.WriteAllLines(naam + ".txt", [x.G.Taal, Regel(x.Release), Regel(x.G.Naam)]);
    }

    public List<(Gevonden G, bool ZelfdeRelease)> Lees(Zoekvraag v, IReadOnlyList<string> talen)
    {
        var film = Film(v);
        var bron = Path.Combine(map, film);
        if (!Directory.Exists(bron)) return [];
        return [.. Directory.EnumerateFiles(bron, "*.txt").Order()
            .Select(pad => (Id: $"{Voorvoegsel}{film}-{Path.GetFileNameWithoutExtension(pad)}", Regels: File.ReadAllLines(pad)))
            .Where(x => x.Regels.Length == 3 && talen.Contains(x.Regels[0], StringComparer.OrdinalIgnoreCase))
            .Select(x => (new Gevonden(x.Id, x.Regels[0], x.Regels[2], 0, "bewaard"), x.Regels[1].Length > 0 && x.Regels[1] == Regel(v.Release ?? "")))];
    }

    /// <summary>De bewaarde ondertitel, of null als het id er niet een van het archief is.</summary>
    public string? Haal(string id)
    {
        if (!id.StartsWith(Voorvoegsel, StringComparison.Ordinal)) return null;
        var delen = id[Voorvoegsel.Length..].Split('-');
        if (delen.Length != 2 || delen.Any(d => d.Length != 32 || !d.All(char.IsAsciiHexDigit))) return null;
        var pad = Path.Combine(map, delen[0], delen[1] + ".vtt");
        return File.Exists(pad) ? File.ReadAllText(pad) : null;
    }

    private static string Regel(string tekst) => tekst.ReplaceLineEndings(" ");

    private static string Hash(string tekst) => Convert.ToHexStringLower(SHA256.HashData(Encoding.UTF8.GetBytes(tekst)))[..32];
}
