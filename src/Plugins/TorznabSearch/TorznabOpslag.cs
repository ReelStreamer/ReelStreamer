using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Data.Sqlite;
using ReelStreamer.PluginSdk;

sealed class TorznabOpslag
{
    private readonly string verbinding;

    public TorznabOpslag(Kern kern) : this(kern.DataMap) { }

    internal TorznabOpslag(string map)
    {
        Directory.CreateDirectory(map);
        verbinding = new SqliteConnectionStringBuilder
        {
            DataSource = Path.Combine(map, "torznab.db"),
            Pooling = false,
        }.ToString();
        using var db = Open();
        using var cmd = db.CreateCommand();
        cmd.CommandText = """
            PRAGMA journal_mode = WAL;
            CREATE TABLE IF NOT EXISTS torrentvondst (
                sleutel TEXT PRIMARY KEY,
                bron TEXT NOT NULL,
                titel TEXT NOT NULL,
                grootte INTEGER,
                seeders INTEGER,
                leechers INTEGER,
                beschrijving TEXT,
                datum INTEGER,
                imdb_id TEXT,
                tmdb_id INTEGER,
                soort TEXT,
                eerst_gezien INTEGER NOT NULL,
                laatst_gezien INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS titelmetadata (
                sleutel TEXT PRIMARY KEY,
                json TEXT NOT NULL,
                opgehaald INTEGER NOT NULL
            );
            """;
        cmd.ExecuteNonQuery();
    }

    public void BewaarVondsten(IReadOnlyList<TorznabBron> bronnen, IReadOnlyList<BronUitslag> resultaten)
    {
        if (!resultaten.Any(bron => bron.Resultaten.Count > 0)) return;
        using var db = Open();
        using var transactie = db.BeginTransaction();
        var nu = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        for (var index = 0; index < bronnen.Count; index++)
        {
            var bron = bronnen[index];
            var bronSleutel = Hash(bron.Url?.AbsoluteUri ?? bron.Naam);
            foreach (var vondst in resultaten[index].Resultaten)
            {
                using var cmd = db.CreateCommand();
                cmd.Transaction = transactie;
                cmd.CommandText = """
                    INSERT INTO torrentvondst (
                        sleutel, bron, titel, grootte, seeders, leechers, beschrijving, datum, imdb_id, tmdb_id,
                        soort, eerst_gezien, laatst_gezien
                    ) VALUES ($sleutel, $bron, $titel, $grootte, $seeders, $leechers, $beschrijving, $datum,
                        $imdb, $tmdb, $soort, $nu, $nu)
                    ON CONFLICT(sleutel) DO UPDATE SET
                        bron = excluded.bron, titel = excluded.titel,
                        grootte = coalesce(excluded.grootte, torrentvondst.grootte),
                        seeders = excluded.seeders, leechers = excluded.leechers,
                        beschrijving = coalesce(excluded.beschrijving, torrentvondst.beschrijving),
                        datum = coalesce(excluded.datum, torrentvondst.datum),
                        imdb_id = coalesce(excluded.imdb_id, torrentvondst.imdb_id),
                        tmdb_id = coalesce(excluded.tmdb_id, torrentvondst.tmdb_id),
                        soort = coalesce(excluded.soort, torrentvondst.soort),
                        laatst_gezien = excluded.laatst_gezien;
                    """;
                // Een indexer kan een download-URL met sleutel als resultaat-ID teruggeven.
                cmd.Parameters.AddWithValue("$sleutel", Hash($"{bronSleutel}|{vondst.Id}"));
                cmd.Parameters.AddWithValue("$bron", vondst.Bron);
                cmd.Parameters.AddWithValue("$titel", vondst.Titel);
                cmd.Parameters.AddWithValue("$grootte", (object?)vondst.Grootte ?? DBNull.Value);
                cmd.Parameters.AddWithValue("$seeders", (object?)vondst.Seeders ?? DBNull.Value);
                cmd.Parameters.AddWithValue("$leechers", (object?)vondst.Leechers ?? DBNull.Value);
                cmd.Parameters.AddWithValue("$beschrijving", (object?)vondst.Beschrijving ?? DBNull.Value);
                cmd.Parameters.AddWithValue("$datum", (object?)vondst.Datum?.ToUnixTimeSeconds() ?? DBNull.Value);
                cmd.Parameters.AddWithValue("$imdb", (object?)vondst.ImdbId ?? DBNull.Value);
                cmd.Parameters.AddWithValue("$tmdb", (object?)vondst.TmdbId ?? DBNull.Value);
                cmd.Parameters.AddWithValue("$soort", (object?)vondst.Soort ?? DBNull.Value);
                cmd.Parameters.AddWithValue("$nu", nu);
                cmd.ExecuteNonQuery();
            }
        }
        transactie.Commit();
    }

    public void BewaarMetadata(string sleutel, JsonElement metadata)
    {
        using var db = Open();
        using var cmd = db.CreateCommand();
        cmd.CommandText = """
            INSERT INTO titelmetadata(sleutel, json, opgehaald) VALUES ($sleutel, $json, $nu)
            ON CONFLICT(sleutel) DO UPDATE SET json = excluded.json, opgehaald = excluded.opgehaald;
            """;
        cmd.Parameters.AddWithValue("$sleutel", sleutel);
        cmd.Parameters.AddWithValue("$json", metadata.GetRawText());
        cmd.Parameters.AddWithValue("$nu", DateTimeOffset.UtcNow.ToUnixTimeSeconds());
        cmd.ExecuteNonQuery();
    }

    public JsonElement LeesMetadata(string sleutel)
    {
        using var db = Open();
        using var cmd = db.CreateCommand();
        cmd.CommandText = "SELECT json FROM titelmetadata WHERE sleutel = $sleutel;";
        cmd.Parameters.AddWithValue("$sleutel", sleutel);
        if (cmd.ExecuteScalar() is not string json) return default;
        using var document = JsonDocument.Parse(json);
        return document.RootElement.Clone();
    }

    private SqliteConnection Open()
    {
        var db = new SqliteConnection(verbinding);
        db.Open();
        return db;
    }

    private static string Hash(string waarde) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(waarde)));
}
