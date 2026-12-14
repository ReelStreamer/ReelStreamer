using System.Collections.Concurrent;

namespace ReelStreamer.Plugins.LokaleMedia;

public sealed record MapStand(string Map, string? Fout, DateTimeOffset Gecontroleerd);

/// <summary>
/// Controleert elke 5 minuten de mediamappen, los van het gewone werk. Een map die niet werkt gaat in slaapstand:
/// er wordt niets naartoe verplaatst, tot een latere controle weer lukt. Een hangende netwerkmap houdt niets op.
/// </summary>
public sealed class MapWacht(Func<string, string?>? proef = null, TimeSpan? geduld = null)
{
    public static readonly TimeSpan Periode = TimeSpan.FromMinutes(5);
    private readonly Func<string, string?> proef = proef ?? Proef;
    private readonly TimeSpan geduld = geduld ?? TimeSpan.FromSeconds(10);
    private readonly ConcurrentDictionary<string, MapStand> standen = new();
    private readonly ConcurrentDictionary<string, Task<string?>> lopend = new();

    public IReadOnlyList<MapStand> Standen => [.. standen.Values.OrderBy(s => s.Map, StringComparer.Ordinal)];

    /// <summary>De melding als de map in slaapstand is, anders null.</summary>
    public string? Slaapt(string map) => standen.TryGetValue(map, out var s) ? s.Fout : null;

    public async Task ControleerAsync(IEnumerable<string> mappen)
    {
        var lijst = mappen.Distinct().ToList();
        foreach (var weg in standen.Keys.Except(lijst).ToList()) standen.TryRemove(weg, out _);
        await Task.WhenAll(lijst.Select(async map =>
        {
            // Hangt de vorige proef nog, dan geen tweede ernaast starten.
            var taak = lopend.AddOrUpdate(map, m => Task.Run(() => proef(m)), (m, oud) => oud.IsCompleted ? Task.Run(() => proef(m)) : oud);
            var klaar = await Task.WhenAny(taak, Task.Delay(geduld)).ConfigureAwait(false) == taak;
            standen[map] = new(map, klaar ? await taak.ConfigureAwait(false) : "De map reageert niet.", DateTimeOffset.UtcNow);
        })).ConfigureAwait(false);
    }

    /// <summary>Kan er in de map geschreven worden? Een map die nog niet bestaat is alleen fout als zijn bovenmap ook ontbreekt.</summary>
    private static string? Proef(string map)
    {
        try
        {
            if (!Directory.Exists(map)) return Directory.Exists(Path.GetDirectoryName(Path.GetFullPath(map))) ? null : "De map is niet bereikbaar.";
            var bestand = Path.Combine(map, ".reelstreamer-controle");
            File.WriteAllText(bestand, "");
            File.Delete(bestand);
            return null;
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return "Er kan niet in de map geschreven worden."; }
    }
}
