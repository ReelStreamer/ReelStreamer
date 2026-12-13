namespace NZBstreamer.Core.Spotnet;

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

    // Als filter in het gewone overzicht: per serie de nieuwste spot die door de filters komt, met het aantal spots.
    private const string Partitie = "PARTITION BY COALESCE(" + Seriesleutel + ", s.id)";
    private static string PerSerieLijst(string filter) => $"""
        WITH n AS (SELECT s.*, COUNT(*) OVER ({Partitie}) AS versies, ROW_NUMBER() OVER ({Partitie} ORDER BY s.datum DESC, s.id DESC) AS nr
                   FROM spots s {filter}),
             k AS (SELECT * FROM n WHERE nr = 1)
        """;
    private static string PerSerieTelling(string filter) => $"SELECT COUNT(DISTINCT COALESCE({Seriesleutel}, s.id)) FROM spots s {filter};";

    public SerieLijst Series(string? tekst, int pagina, int perPagina)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        var zoek = ReleaseNaam.Normaal(tekst ?? "");
        // MAX(datum) laat SQLite de overige kolommen uit de nieuwste spot nemen.
        var basis = $"SELECT {Seriesleutel} AS sleutel, titel, messageid, MAX(datum) AS laatste, COUNT(DISTINCT groep) AS afleveringen, COUNT(*) AS spots"
            + $" FROM spots WHERE {Seriefilter}{(zoek.Length > 0 ? " AND instr(groep, $q) > 0" : "")} GROUP BY sleutel";
        cmd.CommandText = $"SELECT COUNT(*) FROM ({basis}); {basis} ORDER BY laatste DESC, sleutel LIMIT $n OFFSET $o;";
        cmd.Parameters.AddWithValue("$q", zoek);
        var per = Math.Clamp(perPagina, 1, 100);
        cmd.Parameters.AddWithValue("$n", per);
        cmd.Parameters.AddWithValue("$o", (Math.Max(1, pagina) - 1) * (long)per);
        using var r = cmd.ExecuteReader();
        r.Read();
        var totaal = r.GetInt32(0);
        r.NextResult();
        var lijst = new List<SerieRij>();
        while (r.Read())
            lijst.Add(new(r.GetString(0), ReleaseNaam.Lees(r.GetString(1)).Titel, r.GetInt32(4), r.GetInt32(5),
                r.GetString(2), DateTimeOffset.FromUnixTimeSeconds(r.GetInt64(3))));
        return new(totaal, lijst);
    }

    public List<AfleveringSpot> Afleveringen(string sleutel)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        // Bereik in plaats van LIKE: zo gebruikt SQLite de index op groep.
        cmd.CommandText = $"SELECT messageid, titel, grootte, datum FROM spots WHERE (groep = $k OR (groep >= $k || '|s' AND groep < $k || '|t')) AND {Seriefilter} ORDER BY datum DESC LIMIT 2000";
        cmd.Parameters.AddWithValue("$k", sleutel);
        using var r = cmd.ExecuteReader();
        var lijst = new List<AfleveringSpot>();
        while (r.Read())
        {
            var naam = ReleaseNaam.Lees(r.GetString(1));
            lijst.Add(new(r.GetString(0), r.GetString(1), naam.Seizoen, naam.Aflevering, naam.Resolutie, r.GetInt64(2),
                DateTimeOffset.FromUnixTimeSeconds(r.GetInt64(3))));
        }
        return [.. lijst.OrderByDescending(a => a.Seizoen ?? -1).ThenBy(a => a.Aflevering ?? 0).ThenByDescending(a => a.Datum)];
    }
}
