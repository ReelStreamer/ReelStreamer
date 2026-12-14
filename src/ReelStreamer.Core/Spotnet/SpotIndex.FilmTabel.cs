using Microsoft.Data.Sqlite;

namespace ReelStreamer.Core.Spotnet;

/// <summary>Opbouw van films.db.</summary>
public sealed partial class SpotIndex
{
    /// <summary>
    /// De koppelingen staan in een eigen bestand (films.db): het vullen op de achtergrond verandert spots.db dan niet,
    /// zodat de bewaarde totalen geldig blijven. Triggers over bestanden heen bestaan niet: wezen worden bij het starten opgeruimd.
    /// </summary>
    private static void MaakFilmTabel(SqliteConnection c)
    {
        Voer(c, """
            PRAGMA films.journal_mode=WAL;
            CREATE TABLE IF NOT EXISTS films.spot_film (
              spotid TEXT PRIMARY KEY, parentspotid TEXT, soort TEXT, imdbid TEXT, tmdbid INTEGER, parenttmdbid INTEGER, parentimdbid TEXT,
              serietmdbid INTEGER, seizoen INTEGER, aflevering INTEGER, zeker INTEGER NOT NULL, gezocht INTEGER NOT NULL,
              steamid INTEGER, mbid TEXT, gogid INTEGER);
            CREATE INDEX IF NOT EXISTS films.spot_film_tmdb ON spot_film(tmdbid);
            CREATE INDEX IF NOT EXISTS films.spot_film_serie ON spot_film(serietmdbid, seizoen, aflevering);
            CREATE INDEX IF NOT EXISTS films.spot_film_parentspot ON spot_film(parentspotid);
            """);
        if (!HeeftFilmKolom(c, "steamid")) Voer(c, "ALTER TABLE films.spot_film ADD COLUMN steamid INTEGER; ALTER TABLE films.spot_film ADD COLUMN mbid TEXT;");
        if (!HeeftFilmKolom(c, "gogid")) Voer(c, "ALTER TABLE films.spot_film ADD COLUMN gogid INTEGER;");
        Voer(c, """
            CREATE INDEX IF NOT EXISTS films.spot_film_gog ON spot_film(gogid);
            CREATE INDEX IF NOT EXISTS films.spot_film_steam ON spot_film(steamid);
            CREATE INDEX IF NOT EXISTS films.spot_film_mb ON spot_film(mbid);
            """);
        // Versie 2026.12.13.22 had de tabel nog in spots.db: gevonden koppelingen meenemen.
        if (StaatInSpotsDb(c))
            Voer(c, """
                DROP TRIGGER IF EXISTS main.spot_film_ad;
                INSERT OR IGNORE INTO films.spot_film (spotid, parentspotid, soort, imdbid, tmdbid, parenttmdbid, parentimdbid, serietmdbid, seizoen, aflevering, zeker, gezocht)
                  SELECT spotid, parentspotid, soort, imdbid, tmdbid, parenttmdbid, parentimdbid, serietmdbid, seizoen, aflevering, zeker, gezocht
                  FROM main.spot_film WHERE soort IS NOT NULL;
                DROP TABLE main.spot_film;
                """);
        Voer(c, """
            DELETE FROM films.spot_film WHERE spotid NOT IN (SELECT messageid FROM spots);
            UPDATE films.spot_film SET parentspotid = NULL WHERE parentspotid IS NOT NULL AND parentspotid NOT IN (SELECT messageid FROM spots);
            """);
    }

    // Met het schema erbij: spots.db kan nog een oude tabel met dezelfde naam hebben, en die wint anders.
    private static bool HeeftFilmKolom(SqliteConnection c, string kolom)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT COUNT(*) FROM pragma_table_info('spot_film', 'films') WHERE name = $k";
        cmd.Parameters.AddWithValue("$k", kolom);
        return Convert.ToInt32(cmd.ExecuteScalar()) > 0;
    }

    private static bool StaatInSpotsDb(SqliteConnection c)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT 1 FROM main.sqlite_master WHERE type = 'table' AND name = 'spot_film'";
        return cmd.ExecuteScalar() is not null;
    }
}
