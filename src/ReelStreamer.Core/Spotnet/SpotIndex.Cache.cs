using System.Collections.Concurrent;

namespace ReelStreamer.Core.Spotnet;

/// <summary>
/// Kort geheugen voor de serielijst. Alleen voor grote uitkomsten: daar kost rekenen seconden en valt een
/// verschil van een paar spots niet op. Kleine uitkomsten zijn altijd vers.
/// </summary>
public sealed partial class SpotIndex
{
    private static readonly TimeSpan SeriesGeldig = TimeSpan.FromMinutes(5);
    private const int GroteSerielijst = 1_000;

    private readonly ConcurrentDictionary<string, (DateTime Tot, List<SerieRij> Lijst)> serielijsten = new();

    private readonly ConcurrentDictionary<string, bool> seriesBezig = new();

    private readonly Lock nummersSlot = new();
    private (DateTime Tot, Dictionary<string, long> Nummers) serienummers;

    /// <summary>Gemeten: 6 seconden rekenen, en dat voor elke pagina van de catalogus en elke geopende serie.</summary>
    private Dictionary<string, long> OnthoudNummers(Func<Dictionary<string, long>> maak)
    {
        lock (nummersSlot)
        {
            if (serienummers.Tot > DateTime.UtcNow) return serienummers.Nummers;
            var nummers = maak();
            if (nummers.Count >= GroteSerielijst) serienummers = (DateTime.UtcNow + SeriesGeldig, nummers);
            return nummers;
        }
    }

    /// <summary>Een verlopen grote lijst gaat meteen mee; de nieuwe wordt op de achtergrond gemaakt.</summary>
    private List<SerieRij> OnthoudSeries(string zoek, Func<List<SerieRij>> maak)
    {
        if (!serielijsten.TryGetValue(zoek, out var s)) return Vernieuw();
        if (s.Tot <= DateTime.UtcNow && seriesBezig.TryAdd(zoek, true))
            _ = Task.Run(() =>
            {
                try { Vernieuw(); }
                catch (Exception e) when (e is Microsoft.Data.Sqlite.SqliteException or ObjectDisposedException) { }
                finally { seriesBezig.TryRemove(zoek, out _); }
            });
        return s.Lijst;

        List<SerieRij> Vernieuw()
        {
            var lijst = maak();
            if (lijst.Count >= GroteSerielijst)
            {
                if (serielijsten.Count > 5) serielijsten.Clear();
                serielijsten[zoek] = (DateTime.UtcNow + SeriesGeldig, lijst);
            }
            return lijst;
        }
    }
}
