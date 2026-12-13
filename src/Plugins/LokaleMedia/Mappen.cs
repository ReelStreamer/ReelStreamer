using System.Text.Json;

namespace NZBstreamer.Plugins.LokaleMedia;

/// <summary>De ingestelde map per soort.</summary>
public static class Mappen
{
    private static readonly string[] Vast = ["films", "series", "muziek"];

    public static string? Tekst(Dictionary<string, JsonElement> instellingen, string sleutel)
        => instellingen.TryGetValue(sleutel, out var w) && w.ValueKind == JsonValueKind.String ? w.GetString() : null;

    /// <summary>
    /// De hoofdmap van een soort en of het een eigen soort is (alles gaat dan mee), of een melding.
    /// Een eigen map mag nog niet bestaan; de vaste mappen wel (een typefout maakt anders een nieuwe).
    /// </summary>
    public static (string Hoofdmap, bool EigenSoort, string? Fout) Zoek(Dictionary<string, JsonElement> instellingen, string soort)
    {
        var regel = Regels.Alle(s => Tekst(instellingen, s)).FirstOrDefault(r => r.Naam == soort);
        if (regel is not null) return (regel.Map, true, null);
        var map = Vast.Contains(soort) ? Tekst(instellingen, soort) : null;
        return string.IsNullOrWhiteSpace(map) || !Directory.Exists(map)
            ? ("", false, $"De map voor {soort} is niet ingesteld of bestaat niet op de server.")
            : (map, false, null);
    }
}
