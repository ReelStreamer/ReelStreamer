using System.Text.Json;

namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>De ingestelde map per soort.</summary>
public static class Mappen
{
    /// <summary>Alle ingestelde mappen: films, series en muziek plus de eigen soorten.</summary>
    public static List<Regel> Alle(Dictionary<string, JsonElement> instellingen)
        => [.. new[] { ("films", "Films"), ("series", "Series"), ("muziek", "Muziek") }
            .Select(s => new Regel(s.Item2, Tekst(instellingen, s.Item1) ?? "")).Where(m => m.Map.Length > 0),
            .. Regels.Alle(s => Tekst(instellingen, s))];

    /// <summary>
    /// De mappen die in de webclient gestreamd mogen worden: de namen in "streamen" (puntkomma ertussen, "-" is geen enkele).
    /// Is dat nooit opgeslagen, dan geldt de oude schakelaar "overzicht" voor alle mappen samen.
    /// </summary>
    public static List<Regel> Streambaar(Dictionary<string, JsonElement> instellingen)
    {
        var namen = (Tekst(instellingen, "streamen") ?? "").Split(';', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        if (namen.Length > 0) return [.. Alle(instellingen).Where(m => namen.Contains(m.Naam, StringComparer.OrdinalIgnoreCase))];
        var aan = instellingen.TryGetValue("overzicht", out var v)
            && (v.ValueKind == JsonValueKind.True || v.ValueKind == JsonValueKind.String && v.GetString() == "true");
        return aan ? Alle(instellingen) : [];
    }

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
