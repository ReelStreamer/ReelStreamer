namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Eén bestand in een mediamap; Pad is de plek binnen die map.</summary>
public sealed record LokaalBestand(string Pad, long Grootte, DateTimeOffset Gewijzigd);
public sealed record MapInhoud(string Soort, string Map, List<LokaalBestand> Bestanden, string? Fout);

/// <summary>Indexeert de mediamappen. Een map die niet werkt geeft een melding en houdt de andere niet tegen.</summary>
public sealed class MediaIndex(TimeSpan geldig)
{
    private readonly SemaphoreSlim slot = new(1, 1);
    private readonly Dictionary<Regel, (DateTimeOffset Tijd, MapInhoud Inhoud)> bewaard = [];

    public async Task<List<MapInhoud>> LeesAsync(IReadOnlyList<Regel> mappen, bool opnieuw, CancellationToken ct)
    {
        await slot.WaitAsync(ct);
        try
        {
            var vervaltVoor = DateTimeOffset.UtcNow - geldig;
            foreach (var map in bewaard.Where(rij => rij.Value.Tijd <= vervaltVoor).Select(rij => rij.Key).ToList())
                bewaard.Remove(map);

            var uit = new List<MapInhoud>(mappen.Count);
            foreach (var map in mappen)
            {
                ct.ThrowIfCancellationRequested();
                if (opnieuw || !bewaard.TryGetValue(map, out var resultaat))
                {
                    var inhoud = await Task.Run(() => Scan(map, ct), ct);
                    bewaard[map] = resultaat = (DateTimeOffset.UtcNow, inhoud);
                }
                uit.Add(resultaat.Inhoud);
            }
            return uit;
        }
        finally { slot.Release(); }
    }

    private static MapInhoud Scan(Regel map, CancellationToken ct)
    {
        try
        {
            if (!Directory.Exists(map.Map)) return new(map.Naam, map.Map, [], "Deze map bestaat niet of is niet bereikbaar.");
            var opties = new EnumerationOptions { RecurseSubdirectories = true, IgnoreInaccessible = true };
            var bestanden = new DirectoryInfo(map.Map).EnumerateFiles("*", opties)
                .Where(f =>
                {
                    ct.ThrowIfCancellationRequested();
                    return Voorstel.IsInhoud(f.Name);
                })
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
