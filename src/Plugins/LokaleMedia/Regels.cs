namespace NZBstreamer.Plugins.LokaleMedia;

/// <summary>Eigen soort van de gebruiker, bijv. "Audio DTS" naar /mnt/media/audio/DTS.</summary>
public sealed record Regel(string Naam, string Map);

public static class Regels
{
    /// <summary>Leest "Naam=/pad; Naam=/pad" (puntkomma of nieuwe regel); onbruikbare regels vallen weg.</summary>
    public static List<Regel> Lees(string? tekst)
        => [.. (tekst ?? "").Split([';', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
            .Select(r => r.Split('=', 2, StringSplitOptions.TrimEntries))
            .Where(d => d is [{ Length: > 0 }, { Length: > 0 }] && Path.IsPathRooted(d[1]) && d[0] is not ("films" or "series" or "muziek"))
            .Select(d => new Regel(d[0], d[1])).DistinctBy(r => r.Naam)];

    /// <summary>De regel waarvan het laatste woord als los woord in de titel of een bestandsnaam staat.</summary>
    public static Regel? Passend(IReadOnlyList<Regel> regels, string titel, IReadOnlyList<string> namen)
    {
        var woorden = namen.Append(titel).SelectMany(n => n.Split([' ', '.', '_', '-', '[', ']', '(', ')']))
            .ToHashSet(StringComparer.OrdinalIgnoreCase);
        return regels.FirstOrDefault(r => woorden.Contains(r.Naam.Split(' ')[^1]));
    }
}
