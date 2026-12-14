namespace ReelStreamer.Core.Downloaden;

/// <summary>Wist de langst niet gebruikte downloads tot de schijf weer onder de grens zit.</summary>
public sealed class Opruimer(DownloadBeheer downloads, DownloadGebruik gebruik, Func<string, (long Totaal, long Vrij)>? schijf = null)
{
    private readonly Func<string, (long Totaal, long Vrij)> schijf = schijf ?? Meet;
    private readonly Lock slot = new();

    /// <param name="vanaf">Percentage vol waarboven opgeruimd wordt; 0 = uit.</param>
    /// <param name="nodig">Ruimte voor een download die gaat beginnen.</param>
    public List<string> Ruim(int vanaf, long nodig = 0)
    {
        var gewist = new List<string>();
        if (vanaf <= 0) return gewist;
        lock (slot)
        {
            var kandidaten = downloads.Ids().Where(Afgerond).Where(id => !gebruik.InGebruik(id))
                .OrderBy(id => gebruik.LaatstGebruikt(id) ?? downloads.Omvang(id).Datum).ToList();
            foreach (var id in kandidaten)
            {
                var (totaal, vrij) = schijf(downloads.DownloadMapPad);
                if (totaal <= 0 || (totaal - (vrij - nodig)) * 100.0 / totaal <= vanaf) break;
                if (gebruik.InGebruik(id)) continue;
                downloads.Verwijder(id);
                gewist.Add(id);
            }
        }
        return gewist;
    }

    /// <summary>Wist downloads die langer dan <paramref name="uren"/> niet gebruikt zijn; 0 = altijd bewaren.</summary>
    public List<string> RuimOud(int uren, DateTimeOffset nu)
    {
        if (uren <= 0) return [];
        lock (slot)
        {
            var oud = downloads.Ids().Where(Afgerond)
                .Where(id => !gebruik.InGebruik(id) && nu - (gebruik.LaatstGebruikt(id) ?? downloads.Omvang(id).Datum) > TimeSpan.FromHours(uren)).ToList();
            oud.ForEach(downloads.Verwijder);
            return oud;
        }
    }

    /// <summary>Na het sluiten van de speler: wissen als niemand anders hem leest.</summary>
    public bool RuimGesloten(string id)
    {
        lock (slot)
        {
            if (!Afgerond(id) || gebruik.Bezet(id)) return false;
            downloads.Verwijder(id);
            return true;
        }
    }

    // Lopende downloads (elke andere fase) blijven staan.
    private bool Afgerond(string id) => ReelStreamer.Core.Streamen.NzbOpslag.GeldigId(id) && downloads.Status(id) is null or { Fase: "klaar" or "fout" };

    private static (long, long) Meet(string map)
    {
        try
        {
            var d = new DriveInfo(OperatingSystem.IsWindows() ? Path.GetPathRoot(map)! : map);
            return (d.TotalSize, d.AvailableFreeSpace);
        }
        catch (Exception e) when (e is IOException or ArgumentException or UnauthorizedAccessException) { return (0, 0); }
    }
}
