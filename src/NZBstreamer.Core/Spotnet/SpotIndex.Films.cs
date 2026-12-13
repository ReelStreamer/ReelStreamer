using Microsoft.Data.Sqlite;

namespace NZBstreamer.Core.Spotnet;

/// <summary>Een andere spot van dezelfde film of aflevering.</summary>
public sealed record SpotVersie(string MessageId, string Titel, long Grootte);

/// <summary>De relaties tussen spots en TMDB/IMDb: tabel spot_film.</summary>
public sealed partial class SpotIndex
{
    private static void MaakFilmTabel(SqliteConnection c)
    {
        // Een eerdere opzet (nooit uitgebracht) mag weg: alles erin is opnieuw op te zoeken.
        if (HeeftKolom(c, "spot_film", "sleutel") || HeeftKolom(c, "spot_film", "spotid") && !HeeftKolom(c, "spot_film", "serietmdbid")) Voer(c, "DROP TRIGGER IF EXISTS spot_film_ad; DROP TABLE spot_film;");
        Voer(c, """
        CREATE TABLE IF NOT EXISTS spot_film (
          spotid TEXT PRIMARY KEY, parentspotid TEXT, soort TEXT, imdbid TEXT, tmdbid INTEGER, parenttmdbid INTEGER, parentimdbid TEXT,
          serietmdbid INTEGER,          seizoen INTEGER, aflevering INTEGER, zeker INTEGER NOT NULL, gezocht INTEGER NOT NULL);
        CREATE INDEX IF NOT EXISTS spot_film_tmdb ON spot_film(tmdbid);
        CREATE INDEX IF NOT EXISTS spot_film_serie ON spot_film(serietmdbid, seizoen, aflevering);
        CREATE INDEX IF NOT EXISTS spot_film_parentspot ON spot_film(parentspotid);
        CREATE TRIGGER IF NOT EXISTS spot_film_ad AFTER DELETE ON spots BEGIN
          DELETE FROM spot_film WHERE spotid = old.messageid;
          UPDATE spot_film SET parentspotid = NULL WHERE parentspotid = old.messageid; END;
        """);
    }

    private const string Zichtbaar = """
        (s.spotterid IS NULL OR s.spotterid NOT IN (SELECT spotterid FROM geblokkeerd UNION ALL SELECT spotterid FROM zwartelijst))
        AND s.messageid NOT IN (SELECT messageid FROM verborgen)
        """;

    /// <summary>Beeldspots die nog niet zijn opgezocht, nieuwste eerst.</summary>
    public List<(string MessageId, string Titel)> FilmsTeKoppelen(int max)
    {
        var uit = new List<(string, string)>();
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = """
            SELECT s.messageid, s.titel FROM spots s
            WHERE s.categorie = 0 AND NOT EXISTS (SELECT 1 FROM spot_film f WHERE f.spotid = s.messageid)
            ORDER BY s.datum DESC LIMIT $max
            """;
        cmd.Parameters.AddWithValue("$max", max);
        using var r = cmd.ExecuteReader();
        while (r.Read()) uit.Add((r.GetString(0), r.GetString(1)));
        return uit;
    }

    /// <summary>Bewaart de uitkomst. Een zekere match blijft staan.</summary>
    public async Task ZetFilmAsync(SpotFilm film, CancellationToken ct = default)
    {
        await schrijven.WaitAsync(ct);
        try
        {
            using var c = Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = """
                INSERT INTO spot_film (spotid, soort, imdbid, tmdbid, parenttmdbid, parentimdbid, serietmdbid, seizoen, aflevering, zeker, gezocht)
                VALUES ($id, $soort, $imdb, $tmdb, $ptmdb, $pimdb, $serie, $s, $a, $z, $g)
                ON CONFLICT(spotid) DO UPDATE SET soort = $soort, imdbid = $imdb, tmdbid = $tmdb, parenttmdbid = $ptmdb,
                  parentimdbid = $pimdb, serietmdbid = $serie, seizoen = $s, aflevering = $a, zeker = $z, gezocht = $g
                WHERE excluded.zeker >= spot_film.zeker AND excluded.soort IS NOT NULL
                """;
            void Zet(string naam, object? waarde) => cmd.Parameters.AddWithValue(naam, waarde ?? DBNull.Value);
            Zet("$id", film.SpotId); Zet("$soort", film.Soort); Zet("$imdb", film.ImdbId); Zet("$tmdb", film.TmdbId);
            Zet("$ptmdb", film.ParentTmdbId); Zet("$pimdb", film.ParentImdbId); Zet("$serie", film.SerieTmdbId); Zet("$s", film.Seizoen); Zet("$a", film.Aflevering);
            Zet("$z", film.Zeker ? 1 : 0); Zet("$g", DateTimeOffset.UtcNow.ToUnixTimeSeconds());
            cmd.ExecuteNonQuery();
            if (film.SerieTmdbId is null || film.Seizoen is null) return;

            // Aflevering en seizoenpakket aan elkaar knopen, in welke volgorde ze ook binnenkomen.
            cmd.CommandText = film.Aflevering is null
                ? "UPDATE spot_film SET parentspotid = $id WHERE serietmdbid = $serie AND seizoen = $s AND aflevering IS NOT NULL"
                : "UPDATE spot_film SET parentspotid = (SELECT spotid FROM spot_film WHERE serietmdbid = $serie AND seizoen = $s AND aflevering IS NULL LIMIT 1) WHERE spotid = $id";
            cmd.ExecuteNonQuery();
        }
        finally { schrijven.Release(); }
    }

    /// <summary>De nieuwste zichtbare spot van een film, of van een serie (soort "serie").</summary>
    public string? SpotVanFilm(string soort, long tmdbId)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        var waar = soort == "serie" ? "f.serietmdbid = $t" : "f.tmdbid = $t AND f.soort = 'film'";
        cmd.CommandText = $"SELECT s.messageid FROM spot_film f JOIN spots s ON s.messageid = f.spotid WHERE {waar} AND {Zichtbaar} ORDER BY +s.datum DESC LIMIT 1";
        cmd.Parameters.AddWithValue("$t", tmdbId);
        return cmd.ExecuteScalar() as string;
    }

    /// <summary>
    /// Andere versies van dezelfde film of aflevering: zelfde TMDB-nummer, of zelfde naamgroep zolang het nummer
    /// elkaar niet tegenspreekt. Bij series moeten seizoen en aflevering gelijk zijn.
    /// </summary>
    public List<SpotVersie> Versies(string messageId, int max = 100)
    {
        var uit = new List<SpotVersie>();
        if (TitelVan(messageId) is not { } hier) return uit;
        var deel = ReleaseNaam.Lees(hier.Titel);
        using var c = Open();
        using var cmd = c.CreateCommand();
        // UNION in plaats van OR, zodat elke kant zijn eigen index gebruikt. "wie" is de film of serie, leeg = onbekend.
        cmd.CommandText = $"""
            WITH hier AS (SELECT (SELECT groep FROM spots WHERE messageid = $m) AS groep, f.soort, f.tmdbid, f.serietmdbid, f.seizoen, f.aflevering,
                                 f.soort || COALESCE(f.serietmdbid, f.tmdbid) AS wie
                          FROM (SELECT 1) LEFT JOIN spot_film f ON f.spotid = $m),
            kandidaat AS (
              SELECT f.spotid FROM spot_film f, hier h WHERE h.soort = 'film' AND f.tmdbid = h.tmdbid AND f.soort = 'film'
              UNION
              SELECT f.spotid FROM spot_film f, hier h WHERE f.serietmdbid = h.serietmdbid AND f.seizoen IS h.seizoen AND f.aflevering IS h.aflevering
              UNION
              SELECT x.messageid FROM spots x, hier h LEFT JOIN spot_film f ON f.spotid = x.messageid
              WHERE x.groep = h.groep AND (h.wie IS NULL OR f.soort IS NULL OR f.soort || COALESCE(f.serietmdbid, f.tmdbid) = h.wie))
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
            uit.Add(new SpotVersie(r.GetString(0), r.GetString(1), r.GetInt64(2)));
        }
        return uit;
    }
}
