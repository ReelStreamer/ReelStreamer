namespace ReelStreamer.Core.Spotnet;

public sealed partial class SpotIndex
{
    /// <summary>
    /// Andere versies van dezelfde film of aflevering: zelfde TMDB-nummer, of zelfde naamgroep zolang het nummer
    /// elkaar niet tegenspreekt. Bij series moeten seizoen en aflevering gelijk zijn.
    /// </summary>
    public List<SpotVersie> Versies(string messageId, int max = 100)
    {
        var uit = new List<SpotVersie>();
        if (TitelVan(messageId) is not { } hier) return uit;
        var deel = ReleaseNaam.Lees(hier.Titel);
        var verzameling = deel.IsSerie || FilmVersie.IsVerzameling(hier.Titel);
        using var c = Open();
        using var cmd = c.CreateCommand();
        // UNION in plaats van OR, zodat elke kant zijn eigen index gebruikt. "wie" is de film of serie, leeg = onbekend.
        cmd.CommandText = $"""
            WITH hier AS (SELECT (SELECT groep FROM spots WHERE messageid = $m) AS groep, f.soort, f.tmdbid, f.serietmdbid, f.seizoen, f.aflevering, f.steamid, f.mbid, f.gogid,
                                 f.soort || COALESCE(f.serietmdbid, f.tmdbid, f.steamid, f.mbid, f.gogid) AS wie
                          FROM (SELECT 1) LEFT JOIN spot_film f ON f.spotid = $m),
            kandidaat AS (
              SELECT f.spotid FROM spot_film f, hier h WHERE h.soort = 'film' AND f.tmdbid = h.tmdbid AND f.soort = 'film'
              UNION
              SELECT f.spotid FROM spot_film f, hier h WHERE f.serietmdbid = h.serietmdbid AND f.seizoen IS h.seizoen AND f.aflevering IS h.aflevering
              UNION
              SELECT f.spotid FROM spot_film f, hier h WHERE f.steamid = h.steamid
              UNION
              SELECT f.spotid FROM spot_film f, hier h WHERE f.mbid = h.mbid
              UNION
              SELECT f.spotid FROM spot_film f, hier h WHERE f.gogid = h.gogid
              UNION
              SELECT x.messageid FROM spots x, hier h LEFT JOIN spot_film f ON f.spotid = x.messageid
              WHERE x.groep = h.groep AND (h.wie IS NULL OR f.soort IS NULL OR f.soort || COALESCE(f.serietmdbid, f.tmdbid, f.steamid, f.mbid, f.gogid) = h.wie))
            SELECT s.messageid, s.titel, s.grootte FROM spots s
            WHERE s.messageid IN (SELECT spotid FROM kandidaat) AND s.messageid <> $m AND {Zichtbaar}
            ORDER BY +s.datum DESC LIMIT 500
            """;
        cmd.Parameters.AddWithValue("$m", messageId);
        using var r = cmd.ExecuteReader();
        while (r.Read() && uit.Count < max)
        {
            var ander = ReleaseNaam.Lees(r.GetString(1));
            if (deel.IsSerie && (ander.Seizoen != deel.Seizoen || ander.Aflevering != deel.Aflevering)) continue;
            // Een pakket met alle delen is geen andere versie van één film.
            if (!verzameling && FilmVersie.IsVerzameling(r.GetString(1))) continue;
            uit.Add(new SpotVersie(r.GetString(0), r.GetString(1), r.GetInt64(2)));
        }
        return uit;
    }
}
