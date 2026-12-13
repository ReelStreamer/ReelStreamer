using NZBstreamer.Core.Spotnet;

namespace NZBstreamer.Tests;

public class SpotImdbTests
{
    [TestCase("Zie https://www.ondertitels.cc/title/tt5723056 en /imdbid-5723056/", "tt5723056")]
    [TestCase("tt5723056 of toch tt1234567", null)]
    [TestCase("geen nummer, wel ott12 en tt123", null)]
    public void LeesImdb(string tekst, string? verwacht) => Assert.That(SpotIndex.LeesImdb(tekst), Is.EqualTo(verwacht));

    [Test]
    public async Task Series_MetHetzelfdeNummer_ZijnEenSerie()
    {
        var map = Directory.CreateTempSubdirectory("series").FullName;
        using var index = new SpotIndex(map);
        SpotKop Spot(string id, string titel) => new(id, titel, "", "p", 0, ["z1"], 1000, DateTimeOffset.UtcNow, 7, true, "S");
        await index.BewaarAsync("free.pt", 10, [Spot("1@s", "Money Heist S01E01 1080p"), Spot("2@s", "La Casa De Papel S01E02 1080p")], []);
        Assert.That(index.Series(null, 1, 10).Totaal, Is.EqualTo(2));

        await index.ZetFilmAsync(new("1@s", "serie", SerieTmdbId: 71446, Seizoen: 1, Aflevering: 1));
        await index.ZetFilmAsync(new("2@s", "serie", SerieTmdbId: 71446, Seizoen: 1, Aflevering: 2));

        var serie = index.Series(null, 1, 10);
        Assert.That((serie.Totaal, serie.Series[0].Spots), Is.EqualTo((1, 2)));
        Assert.That(index.Afleveringen(serie.Series[0].Sleutel), Has.Count.EqualTo(2));
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }

    [Test]
    public async Task Aflevering_KrijgtHetSeizoenpakketAlsOuder()
    {
        var map = Directory.CreateTempSubdirectory("ouder").FullName;
        using var index = new SpotIndex(map);
        SpotKop Spot(string id, string titel) => new(id, titel, "", "p", 0, ["z1"], 1000, DateTimeOffset.UtcNow, 7, true, "S");
        await index.BewaarAsync("free.pt", 10, [Spot("a@s", "Show S01E01"), Spot("p@s", "Show S01"), Spot("b@s", "Show S01E02")], []);

        await index.ZetFilmAsync(new("a@s", "serie", 11, SerieTmdbId: 5, Seizoen: 1, Aflevering: 1));
        await index.ZetFilmAsync(new("p@s", "serie", SerieTmdbId: 5, Seizoen: 1));
        await index.ZetFilmAsync(new("b@s", "serie", 12, SerieTmdbId: 5, Seizoen: 1, Aflevering: 2));

        using (var c = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={Path.Combine(map, "spots.db")};Pooling=False"))
        {
            c.Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = "SELECT group_concat(spotid || '>' || COALESCE(parentspotid, '-'), ' ') FROM (SELECT * FROM spot_film ORDER BY spotid)";
            Assert.That(cmd.ExecuteScalar(), Is.EqualTo("a@s>p@s b@s>p@s p@s>-"));
        }
        Assert.That(index.Versies("a@s"), Is.Empty);
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }

    [Test]
    public async Task Versies_OpFilmnummer_OokOnderEenAndereNaam()
    {
        var map = Directory.CreateTempSubdirectory("films").FullName;
        using var index = new SpotIndex(map);
        SpotKop Spot(string id, string titel) => new(id, titel, "", "p", 0, ["a9"], 1000, DateTimeOffset.UtcNow, 7, true, "S");
        await index.BewaarAsync("free.pt", 10, [Spot("1@s", "Heat 1995 1080p"), Spot("2@s", "Vuur 1995 2160p"), Spot("3@s", "Heat 1995 720p")], []);
        Assert.That(index.FilmsTeKoppelen(10), Has.Count.EqualTo(3));

        await index.ZetFilmAsync(new("1@s", "film", 949, "tt0113277", Zeker: true));
        await index.ZetFilmAsync(new("2@s", "film", 949));
        await index.ZetFilmAsync(new("3@s", "film", 1));       // zelfde naam, andere film
        await index.ZetFilmAsync(new("1@s", "film", 5));       // minder zeker: blijft 949

        Assert.That(index.Versies("1@s").Select(v => v.MessageId), Is.EqualTo(new[] { "2@s" }));
        Assert.That(index.FilmsTeKoppelen(10), Is.Empty);
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}

public class SpotKoppelenTests
{
    private sealed class NepTmdb : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage r, CancellationToken ct)
        {
            var pad = r.RequestUri!.AbsolutePath;
            var json = pad.EndsWith("/search/tv") ? """{"results":[{"id":5}]}"""
                : pad.EndsWith("/tv/5") ? """{"id":5,"name":"Show","genres":[],"external_ids":{"imdb_id":"tt0000005"}}"""
                : pad.EndsWith("/season/3") ? """{"id":33,"episodes":[{"episode_number":4,"id":344}]}"""
                : pad.EndsWith("/episode/4/external_ids") ? """{"imdb_id":"tt0000344"}""" : "{}";
            return Task.FromResult(new HttpResponseMessage(System.Net.HttpStatusCode.OK) { Content = new StringContent(json) });
        }
    }

    [Test]
    public async Task Aflevering_HeeftSeizoenAlsOuder_EnPakketHeeftSerieAlsOuder()
    {
        var map = Directory.CreateTempSubdirectory("koppel").FullName;
        using var index = new SpotIndex(map);
        using var tmdb = new NZBstreamer.Core.Metadata.Tmdb(map, () => "abc", () => "nl-NL", new NepTmdb());
        SpotKop Spot(string id, string titel) => new(id, titel, "", "p", 0, ["z1"], 1000, DateTimeOffset.UtcNow, 7, true, "S");
        await index.BewaarAsync("free.pt", 10, [Spot("a@s", "Show S03E04"), Spot("p@s", "Show S03")], []);

        await NZBstreamer.Core.Metadata.TmdbKoppelen.KoppelAsync(index, tmdb, "p@s", "Show S03");
        await NZBstreamer.Core.Metadata.TmdbKoppelen.KoppelAsync(index, tmdb, "a@s", "Show S03E04");

        using (var c = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={Path.Combine(map, "spots.db")};Pooling=False"))
        {
            c.Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = "SELECT group_concat(spotid||' '||COALESCE(parentspotid,'-')||' '||COALESCE(imdbid,'-')||' '||tmdbid||' '||parenttmdbid||' '||parentimdbid||' '||serietmdbid, ' | ') FROM (SELECT * FROM spot_film ORDER BY spotid)";
            Assert.That(cmd.ExecuteScalar(), Is.EqualTo("a@s p@s tt0000344 344 33 tt0000005 5 | p@s - - 33 5 tt0000005 5"));
        }
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}

public class LokalePosterTests
{
    [Test]
    public async Task PosterVanInternet_GaatVoorDeSpotafbeelding()
    {
        var map = Directory.CreateTempSubdirectory("poster").FullName;
        var cache = new AfbeeldingCache(map, () => null!, () => null!, () => null);
        Assert.That(cache.Lokaal("1@s"), Is.Null);
        Assert.That(await cache.BewaarPosterAsync("1@s", [1, 2, 3]), Is.Null);

        await cache.BewaarPosterAsync("1@s", [0xFF, 0xD8, 0xFF, 0xD9]);

        Assert.That(cache.Lokaal("<1@s>")!.Pad, Does.EndWith("-poster.jpg"));
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}
