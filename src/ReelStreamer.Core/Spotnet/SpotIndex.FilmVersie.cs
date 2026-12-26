namespace ReelStreamer.Core.Spotnet;

public sealed partial class SpotIndex
{
    /// <summary>
    /// De spot die een film het best vertegenwoordigt. Een gewone versie die in het Nederlands te volgen is blijft staan.
    /// Anders gaat de nieuwste gewone versie met Nederlands voor, en bij een schijfkopie of 3D desnoods een zonder.
    /// Voor de taal moeten titel en jaar gelijk zijn: een TMDB-koppeling is soms fout ("Mayhem" bij "Mutant Mayhem").
    /// </summary>
    public string BesteVersie(string messageId, string titel, string subcats, long? tmdbId)
    {
        var schijf = FilmVersie.IsSchijf(titel, subcats);
        var jaar = ReleaseNaam.Lees(titel).Jaar;
        if (!schijf && (jaar is null || FilmTaal.IsNederlands(titel, subcats))) return messageId;
        using var c = Open();
        using var cmd = c.CreateCommand();
        // De + houdt SQLite van de categorie-index af: die loopt langs alle films (1,8 s in plaats van 1 ms).
        // Zelfde naamgroep, of bij een schijf ook hetzelfde TMDB-nummer; een spot die aan een andere film gekoppeld is telt niet mee.
        cmd.CommandText = $"""
            SELECT s.messageid, s.titel, s.subcats, s.groep = (SELECT groep FROM spots WHERE messageid = $m) FROM spots s LEFT JOIN spot_film f ON f.spotid = s.messageid
            WHERE s.messageid IN (SELECT messageid FROM spots WHERE groep = (SELECT groep FROM spots WHERE messageid = $m)
                                  UNION SELECT spotid FROM spot_film WHERE $s AND tmdbid = $t AND soort = 'film')
              AND s.messageid <> $m AND +s.categorie = 0 AND ($t IS NULL OR f.tmdbid IS NULL OR f.tmdbid = $t) AND {Zichtbaar}
            ORDER BY +s.datum DESC LIMIT 200
            """;
        cmd.Parameters.AddWithValue("$m", messageId);
        cmd.Parameters.AddWithValue("$s", schijf);
        cmd.Parameters.AddWithValue("$t", tmdbId ?? (object)DBNull.Value);
        using var r = cmd.ExecuteReader();
        string? gewoon = null, gekoppeld = null, gekoppeldNl = null;
        while (r.Read())
        {
            var ander = r.GetString(1);
            if (FilmVersie.IsSchijf(ander, r.GetString(2)) || FilmVersie.IsVerzameling(ander)) continue;
            // Een koppeling kan fout zijn: twee verschillende jaartallen zijn twee films.
            if (jaar is not null && ReleaseNaam.Lees(ander).Jaar is { } j && j != jaar) continue;
            var zelfdeNaam = !r.IsDBNull(3) && r.GetBoolean(3);
            var nederlands = FilmTaal.IsNederlands(ander, r.GetString(2));
            if (zelfdeNaam && jaar is not null && nederlands) return r.GetString(0);
            if (zelfdeNaam) gewoon ??= r.GetString(0);
            else if (nederlands) gekoppeldNl ??= r.GetString(0);
            else gekoppeld ??= r.GetString(0);
        }
        return schijf ? gewoon ?? gekoppeldNl ?? gekoppeld ?? messageId : messageId;
    }
}
