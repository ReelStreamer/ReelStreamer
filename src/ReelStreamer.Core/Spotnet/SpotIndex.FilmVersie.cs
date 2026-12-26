namespace ReelStreamer.Core.Spotnet;

public sealed partial class SpotIndex
{
    /// <summary>
    /// De spot die een film het best vertegenwoordigt: de gegeven spot, of bij een schijfkopie of 3D de nieuwste gewone
    /// versie van dezelfde film. Is die er niet, dan blijft het de gegeven spot.
    /// </summary>
    public string GewoneVersie(string messageId, string titel, string subcats, long? tmdbId)
    {
        if (!FilmVersie.IsSchijf(titel, subcats)) return messageId;
        using var c = Open();
        using var cmd = c.CreateCommand();
        // De + houdt SQLite van de categorie-index af: die loopt langs alle films (1,8 s in plaats van 1 ms).
        // Zelfde naamgroep, of hetzelfde TMDB-nummer; een spot die aan een andere film gekoppeld is telt niet mee.
        cmd.CommandText = $"""
            SELECT s.messageid, s.titel, s.subcats FROM spots s LEFT JOIN spot_film f ON f.spotid = s.messageid
            WHERE s.messageid IN (SELECT messageid FROM spots WHERE groep = (SELECT groep FROM spots WHERE messageid = $m)
                                  UNION SELECT spotid FROM spot_film WHERE tmdbid = $t AND soort = 'film')
              AND s.messageid <> $m AND +s.categorie = 0 AND ($t IS NULL OR f.tmdbid IS NULL OR f.tmdbid = $t) AND {Zichtbaar}
            ORDER BY +s.datum DESC LIMIT 200
            """;
        cmd.Parameters.AddWithValue("$m", messageId);
        cmd.Parameters.AddWithValue("$t", tmdbId ?? (object)DBNull.Value);
        using var r = cmd.ExecuteReader();
        var jaar = ReleaseNaam.Lees(titel).Jaar;
        while (r.Read())
        {
            var ander = r.GetString(1);
            if (FilmVersie.IsSchijf(ander, r.GetString(2)) || FilmVersie.IsVerzameling(ander)) continue;
            // Een koppeling kan fout zijn: twee verschillende jaartallen zijn twee films.
            if (jaar is not null && ReleaseNaam.Lees(ander).Jaar is { } j && j != jaar) continue;
            return r.GetString(0);
        }
        return messageId;
    }
}
