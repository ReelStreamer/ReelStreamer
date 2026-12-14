namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Eén bestand in een mediamap; Pad is de plek binnen die map.</summary>
public sealed record LokaalBestand(string Pad, long Grootte, DateTimeOffset Gewijzigd);
public sealed record MapInhoud(string Soort, string Map, List<LokaalBestand> Bestanden, string? Fout);

/// <summary>Indexeert de mediamappen. Een map die niet werkt geeft een melding en houdt de andere niet tegen.</summary>
public sealed class MediaIndex(TimeSpan geldig)
{
    private const int MaxPerMap = 5000;
    private readonly SemaphoreSlim slot = new(1, 1);
    private (string Sleutel, DateTimeOffset Tijd, List<MapInhoud> Mappen)? bewaard;

    public async Task<List<MapInhoud>> LeesAsync(IReadOnlyList<Regel> mappen, bool opnieuw, CancellationToken ct)
    {
        var sleutel = string.Join('\n', mappen.Select(m => m.Naam + "=" + m.Map));
        await slot.WaitAsync(ct);
        try
        {
            if (!opnieuw && bewaard is { } b && b.Sleutel == sleutel && DateTimeOffset.UtcNow - b.Tijd < geldig) return b.Mappen;
            var uit = await Task.Run(() => mappen.Select(Scan).ToList(), ct);
            bewaard = (sleutel, DateTimeOffset.UtcNow, uit);
            return uit;
        }
        finally { slot.Release(); }
    }

    private static MapInhoud Scan(Regel map)
    {
        try
        {
            if (!Directory.Exists(map.Map)) return new(map.Naam, map.Map, [], "Deze map bestaat niet of is niet bereikbaar.");
            var opties = new EnumerationOptions { RecurseSubdirectories = true, IgnoreInaccessible = true };
            var bestanden = new DirectoryInfo(map.Map).EnumerateFiles("*", opties)
                .Where(f => Voorstel.IsInhoud(f.Name))
                .Take(MaxPerMap)
                .Select(f => new LokaalBestand(Path.GetRelativePath(map.Map, f.FullName), f.Length, f.LastWriteTimeUtc))
                .OrderBy(f => f.Pad, StringComparer.OrdinalIgnoreCase).ToList();
            return new(map.Naam, map.Map, bestanden, null);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException)
        {
            return new(map.Naam, map.Map, [], "Deze map kon niet worden gelezen.");
        }
    }
}
