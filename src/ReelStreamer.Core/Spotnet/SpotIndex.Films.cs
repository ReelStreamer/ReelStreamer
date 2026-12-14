using Microsoft.Data.Sqlite;

namespace ReelStreamer.Core.Spotnet;

/// <summary>Een andere spot van dezelfde film of aflevering.</summary>
public sealed record SpotVersie(string MessageId, string Titel, long Grootte);

/// <summary>De relaties tussen spots en TMDB/IMDb: tabel spot_film.</summary>
public sealed partial class SpotIndex
{
    private const string Zichtbaar = """
        (s.spotterid IS NULL OR s.spotterid NOT IN (SELECT spotterid FROM geblokkeerd UNION ALL SELECT spotterid FROM zwartelijst))
        AND s.messageid NOT IN (SELECT messageid FROM verborgen)
        """;

    /// <summary>Bewaart de uitkomst. Een zekere match blijft staan.</summary>
    public async Task ZetFilmAsync(SpotFilm film, CancellationToken ct = default)
    {
        await schrijven.WaitAsync(ct);
        try
        {
            using var c = Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = """
                INSERT INTO spot_film (spotid, soort, imdbid, tmdbid, parenttmdbid, parentimdbid, serietmdbid, seizoen, aflevering, zeker, gezocht, steamid, mbid, gogid)
                VALUES ($id, $soort, $imdb, $tmdb, $ptmdb, $pimdb, $serie, $s, $a, $z, $g, $steam, $mb, $gog)
                ON CONFLICT(spotid) DO UPDATE SET soort = $soort, imdbid = $imdb, tmdbid = $tmdb, parenttmdbid = $ptmdb,
                  parentimdbid = $pimdb, serietmdbid = $serie, seizoen = $s, aflevering = $a, zeker = $z, gezocht = $g, steamid = $steam, mbid = $mb, gogid = $gog
                WHERE excluded.zeker >= spot_film.zeker AND excluded.soort IS NOT NULL
                """;
            void Zet(string naam, object? waarde) => cmd.Parameters.AddWithValue(naam, waarde ?? DBNull.Value);
            Zet("$id", film.SpotId); Zet("$soort", film.Soort); Zet("$imdb", film.ImdbId); Zet("$tmdb", film.TmdbId);
            Zet("$ptmdb", film.ParentTmdbId); Zet("$pimdb", film.ParentImdbId); Zet("$serie", film.SerieTmdbId); Zet("$s", film.Seizoen); Zet("$a", film.Aflevering);
            Zet("$steam", film.SteamId); Zet("$mb", film.MbId); Zet("$gog", film.GogId); Zet("$z", film.Zeker ? 1 : 0); Zet("$g", DateTimeOffset.UtcNow.ToUnixTimeSeconds());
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
}
