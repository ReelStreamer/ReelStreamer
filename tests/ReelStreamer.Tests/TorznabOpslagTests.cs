extern alias torznab;

using System.Text.Json;
using Microsoft.Data.Sqlite;
using BronUitslag = torznab::BronUitslag;
using TorznabBron = torznab::TorznabBron;
using TorznabOpslag = torznab::TorznabOpslag;
using TorznabTreffer = torznab::TorznabTreffer;

namespace ReelStreamer.Tests;

public sealed class TorznabOpslagTests
{
    [Test]
    public void BewaartTorrentvondstenEnMetadataOverMeerdereStarten()
    {
        var map = Directory.CreateTempSubdirectory("torznab-opslag-");
        try
        {
            const string download = "https://example.test/download?apikey=test-geheim";
            var bron = new TorznabBron("Testbron", new Uri("https://example.test/api"), "test-geheim");
            var treffer = new TorznabTreffer(download, "Testfilm.2021", bron.Naam, download, null, 1234, 5, 2,
                "Beschrijving", DateTimeOffset.UtcNow, "tt0111161", 278, "film");
            const string sleutel = "tmdb/imdb/tt0111161";
            using var metadata = JsonDocument.Parse("""{"titel":"Testfilm","poster":"https://image.tmdb.org/poster.jpg","genres":["Drama"]}""");

            var eerste = new TorznabOpslag(map.FullName);
            eerste.BewaarVondsten([bron], [new BronUitslag(bron.Naam, [treffer], null)]);
            eerste.BewaarMetadata(sleutel, metadata.RootElement);

            var herstart = new TorznabOpslag(map.FullName);
            herstart.BewaarVondsten([bron], [new BronUitslag(bron.Naam, [treffer with { Seeders = 8, TmdbId = null }], null)]);
            Assert.That(herstart.LeesMetadata(sleutel).GetRawText(), Is.EqualTo(metadata.RootElement.GetRawText()));
            Assert.That(herstart.LeesMetadata("onbekend").ValueKind, Is.EqualTo(JsonValueKind.Undefined));

            using var db = new SqliteConnection(new SqliteConnectionStringBuilder
            {
                DataSource = Path.Combine(map.FullName, "torznab.db"),
                Pooling = false,
            }.ToString());
            db.Open();
            using var cmd = db.CreateCommand();
            cmd.CommandText = "SELECT sleutel, seeders, tmdb_id FROM torrentvondst;";
            using var rij = cmd.ExecuteReader();
            Assert.That(rij.Read(), Is.True);
            Assert.Multiple(() =>
            {
                Assert.That(rij.GetString(0), Does.Not.Contain("test-geheim"));
                Assert.That(rij.GetInt32(1), Is.EqualTo(8));
                Assert.That(rij.GetInt64(2), Is.EqualTo(278));
            });
            Assert.That(rij.Read(), Is.False);
        }
        finally
        {
            map.Delete(recursive: true);
        }
    }
}
