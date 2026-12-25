namespace ReelStreamer.Core.Spotnet;

/// <summary>Eén serie in het overzicht: alle seizoenen en afleveringen samen.</summary>
public sealed record SerieRij(string Sleutel, string Titel, int Afleveringen, int Spots, string MessageId, DateTimeOffset Laatste);
public sealed record SerieLijst(int Totaal, List<SerieRij> Series);
/// <summary>Eén spot van een aflevering; zonder seizoen (niet uit de naam te halen) is Seizoen null.</summary>
public sealed record AfleveringSpot(string MessageId, string Titel, int? Seizoen, int? Aflevering, string? Resolutie, long Grootte, DateTimeOffset Datum);

public sealed partial class SpotIndex
{
    private const string Seriefilter = "categorie = 0 AND subcats LIKE '%|z1|%' AND groep IS NOT NULL"
        + " AND (spotterid IS NULL OR spotterid NOT IN (SELECT spotterid FROM geblokkeerd UNION ALL SELECT spotterid FROM zwartelijst))"
        + " AND messageid NOT IN (SELECT messageid FROM verborgen)";
    // De groep is "titel|s01e02"; alles vóór "|s" hoort bij dezelfde serie.
    private const string Seriesleutel = "CASE WHEN instr(groep, '|s') > 0 THEN substr(groep, 1, instr(groep, '|s') - 1) ELSE groep END";

    // Naam van de serie → TMDB-nummer, voor zover al gekoppeld: twee namen met hetzelfde nummer zijn één serie.
    private const string Serienummers = "WITH nummer AS MATERIALIZED (SELECT " + Seriesleutel + " AS naam, MIN(f.serietmdbid) AS tv"
        + " FROM spot_film f JOIN spots s ON s.messageid = f.spotid WHERE f.serietmdbid IS NOT NULL AND s.groep IS NOT NULL GROUP BY naam) ";

    // Als filter in het gewone overzicht: per serie de nieuwste spot die door de filters komt, met het aantal spots.
    private const string Partitie = "PARTITION BY COALESCE(" + Seriesleutel + ", s.id)";
    private static string PerSerieLijst(string filter) => $"""
        WITH n AS (SELECT s.*, COUNT(*) OVER ({Partitie}) AS versies, ROW_NUMBER() OVER ({Partitie} ORDER BY s.datum DESC, s.id DESC) AS nr
                   FROM spots s {filter}),
             k AS (SELECT * FROM n WHERE nr = 1)
        """;
    private static string PerSerieTelling(string filter) => $"SELECT COUNT(DISTINCT COALESCE({Seriesleutel}, s.id)) FROM spots s {filter}";

    public SerieLijst Series(string? tekst, int pagina, int perPagina, bool catalogus = false)
    {
        var zoek = ReleaseNaam.Normaal(tekst ?? "");
        // De hele lijst in een keer: elke pagina kost anders evenveel rekenwerk als alles.
        var alle = OnthoudSeries(zoek, () => AlleSeriesRijen(zoek));
        var per = Math.Clamp(perPagina, 1, catalogus ? 500 : 100);
        var vanaf = (int)Math.Min(alle.Count, (Math.Max(1, pagina) - 1) * (long)per);
        return new(alle.Count, alle.GetRange(vanaf, Math.Min(per, alle.Count - vanaf)));
    }

    private List<SerieRij> AlleSeriesRijen(string zoek)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        // MAX(datum) laat SQLite de overige kolommen uit de nieuwste spot nemen.
        cmd.CommandText = $"SELECT {Seriesleutel} AS sleutel, titel, messageid, MAX(datum) AS laatste, COUNT(DISTINCT groep) AS afleveringen, COUNT(*) AS spots"
            + $" FROM spots WHERE {Seriefilter}{(zoek.Length > 0 ? " AND instr(groep, $q) > 0" : "")} GROUP BY sleutel ORDER BY laatste DESC, sleutel";
        cmd.Parameters.AddWithValue("$q", zoek);
        var nummers = SerieNummersPerNaam(c);
        var plek = new Dictionary<long, int>();
        var lijst = new List<SerieRij>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
        {
            var rij = new SerieRij(r.GetString(0), ReleaseNaam.Lees(r.GetString(1)).Titel, r.GetInt32(4), r.GetInt32(5),
                r.GetString(2), DateTimeOffset.FromUnixTimeSeconds(r.GetInt64(3)));
            // Samenvoegen hier en niet in SQL: dat scheelt seconden. De nieuwste naam staat vooraan en blijft.
            if (!nummers.TryGetValue(rij.Sleutel, out var tv)) { lijst.Add(rij); continue; }
            if (!plek.TryGetValue(tv, out var i)) { plek[tv] = lijst.Count; lijst.Add(rij); continue; }
            lijst[i] = lijst[i] with { Afleveringen = lijst[i].Afleveringen + rij.Afleveringen, Spots = lijst[i].Spots + rij.Spots };
        }
        return lijst;
    }

    private static Dictionary<string, long> SerieNummersPerNaam(Microsoft.Data.Sqlite.SqliteConnection c)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = Serienummers + "SELECT naam, tv FROM nummer";
        using var r = cmd.ExecuteReader();
        var uit = new Dictionary<string, long>(StringComparer.Ordinal);
        while (r.Read()) uit[r.GetString(0)] = r.GetInt64(1);
        return uit;
    }

    /// <summary>Alle namen waaronder deze serie voorkomt, volgens het TMDB-nummer.</summary>
    private static List<string> NamenVanSerie(Microsoft.Data.Sqlite.SqliteConnection c, string sleutel)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = Serienummers + "SELECT naam FROM nummer WHERE tv IN (SELECT tv FROM nummer WHERE naam = $k) AND naam <> $k";
        cmd.Parameters.AddWithValue("$k", sleutel);
        var namen = new List<string> { sleutel };
        using var r = cmd.ExecuteReader();
        while (r.Read()) namen.Add(r.GetString(0));
        return namen;
    }

    public List<AfleveringSpot> Afleveringen(string sleutel)
    {
        using var c = Open();
        return LeesSpots(c, NamenVanSerie(c, sleutel), default);
    }

    public Dictionary<string, List<AfleveringSpot>> CatalogusSpots(IEnumerable<string> sleutels, CancellationToken ct)
    {
        using var c = Open();
        var nummers = SerieNummersPerNaam(c);
        var namen = nummers.ToLookup(p => p.Value, p => p.Key);
        return sleutels.ToDictionary(k => k, k => LeesSpots(c,
            nummers.TryGetValue(k, out var nummer) ? namen[nummer] : [k], ct));
    }

    private static List<AfleveringSpot> LeesSpots(Microsoft.Data.Sqlite.SqliteConnection c,
        IEnumerable<string> namen, CancellationToken ct)
    {
        using var cmd = c.CreateCommand();
        // Bereik in plaats van LIKE: zo gebruikt SQLite de index op groep.
        cmd.CommandText = $"SELECT messageid, titel, grootte, datum FROM spots INDEXED BY spots_groep WHERE (groep = $k OR (groep >= $k || '|s' AND groep < $k || '|t')) AND {Seriefilter} ORDER BY datum DESC LIMIT 2000";
        var k = cmd.Parameters.AddWithValue("$k", "");
        var lijst = new List<AfleveringSpot>();
        foreach (var serienaam in namen)
        {
            ct.ThrowIfCancellationRequested();
            k.Value = serienaam;
            using var r = cmd.ExecuteReader();
            while (r.Read())
            {
                var naam = ReleaseNaam.Lees(r.GetString(1));
                lijst.Add(new(r.GetString(0), r.GetString(1), naam.Seizoen, naam.Aflevering, naam.Resolutie, r.GetInt64(2),
                    DateTimeOffset.FromUnixTimeSeconds(r.GetInt64(3))));
            }
        }
        return [.. lijst.OrderByDescending(a => a.Seizoen ?? -1).ThenBy(a => a.Aflevering ?? 0).ThenByDescending(a => a.Datum)];
    }
}
