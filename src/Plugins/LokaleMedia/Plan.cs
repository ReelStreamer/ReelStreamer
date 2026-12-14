namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Eén bestand en de map waar het heen gaat.</summary>
public sealed record Stap(string Bron, long Grootte, string Doelmap);

public static class Plan
{
    /// <summary>
    /// Films, series en muziek: alleen media, plat in de doelmap. Eigen soort: alles, met de submappen
    /// van de download (een programma werkt anders niet meer).
    /// </summary>
    public static List<Stap> Maak(Download download, string doelmap, bool eigenSoort)
    {
        var gekozen = download.Bestanden.Where(b => eigenSoort || Voorstel.IsMedia(b.Naam)).ToList();
        if (!eigenSoort) return [.. gekozen.Select(b => new Stap(b.Pad, b.Grootte, doelmap))];
        var basis = Basismap([.. gekozen.Select(b => Path.GetDirectoryName(b.Pad)!)]);
        return [.. gekozen.Select(b => new Stap(b.Pad, b.Grootte,
            Path.GetFullPath(Path.Combine(doelmap, Path.GetRelativePath(basis, Path.GetDirectoryName(b.Pad)!)))))];
    }

    private static string Basismap(IReadOnlyList<string> mappen)
    {
        var basis = mappen.Count > 0 ? mappen[0] : "";
        while (mappen.Any(m => m != basis && !m.StartsWith(basis + Path.DirectorySeparatorChar, StringComparison.Ordinal)))
            basis = Path.GetDirectoryName(basis)!;
        return basis;
    }
}
