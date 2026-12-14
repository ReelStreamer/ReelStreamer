using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Tests;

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

        using (var c = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={Path.Combine(map, "films.db")};Pooling=False"))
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
        SpotKop Spot(string id, string titel) => new(id, titel, "", "p", 0, ["z0"], 1000, DateTimeOffset.UtcNow, 7, true, "S");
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
        using var tmdb = new ReelStreamer.Core.Metadata.Tmdb(map, () => "abc", () => "nl-NL", new NepTmdb());
        SpotKop Spot(string id, string titel) => new(id, titel, "", "p", 0, ["z1"], 1000, DateTimeOffset.UtcNow, 7, true, "S");
        await index.BewaarAsync("free.pt", 10, [Spot("a@s", "Show S03E04"), Spot("p@s", "Show S03")], []);

        await ReelStreamer.Core.Metadata.TmdbKoppelen.KoppelAsync(index, tmdb, "p@s", "Show S03");
        await ReelStreamer.Core.Metadata.TmdbKoppelen.KoppelAsync(index, tmdb, "a@s", "Show S03E04");

        using (var c = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={Path.Combine(map, "films.db")};Pooling=False"))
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

public class AndereNamenTests
{
    [Test]
    public void AkaEnExtraJaartal_GevenEenTweedeKans() => Assert.Multiple(() =>
    {
        Assert.That(ReelStreamer.Core.Metadata.Tmdb.AndereNamen("Jagten aka The Hunt"), Is.EqualTo(new[] { "Jagten", "The Hunt" }));
        Assert.That(ReelStreamer.Core.Metadata.Tmdb.AndereNamen("The Amateur 2025"), Is.EqualTo(new[] { "The Amateur" }));
        Assert.That(ReelStreamer.Core.Metadata.Tmdb.AndereNamen("Bullit Train 3D"), Is.EqualTo(new[] { "Bullit Train" }));
        Assert.That(ReelStreamer.Core.Metadata.Tmdb.AndereNamen("Heat"), Is.Empty);
    });
}

public class PlannerTests
{
    [Test]
    public void Namen_VoorSteamEnMusicBrainz() => Assert.Multiple(() =>
    {
        Assert.That(ReelStreamer.Core.Metadata.SteamWinkel.SpelNaam("Hades.II.v1.0-TENOKE"), Is.EqualTo("Hades II"));
        Assert.That(ReelStreamer.Core.Metadata.SteamWinkel.SpelNaam("Cyberpunk 2077 [FitGirl Repack]"), Is.EqualTo("Cyberpunk 2077"));
        Assert.That(ReelStreamer.Core.Metadata.MusicBrainz.Lees("Queen - Jazz (1978) FLAC"), Is.EqualTo(("Queen", "Jazz")));
        Assert.That(ReelStreamer.Core.Metadata.MusicBrainz.Lees("Verzamel top 40"), Is.Null);
    });

    [Test]
    public void Uren_OokOverMiddernacht() => Assert.Multiple(() =>
    {
        var nacht = new ReelStreamer.Server.TaakInstelling(true, 23, 6);
        Assert.That(new[] { nacht.MagNu(23), nacht.MagNu(2), nacht.MagNu(6), nacht.MagNu(12) }, Is.EqualTo(new[] { true, true, false, false }));
        Assert.That(new ReelStreamer.Server.TaakInstelling().MagNu(12), Is.True);
        Assert.That(new ReelStreamer.Server.TaakInstelling(false).MagNu(12), Is.False);
    });
}

public class TaakLoopTests
{
    private sealed class Wachter : ReelStreamer.Server.IAchtergrondTaak
    {
        public readonly TaskCompletionSource Begonnen = new(), Afgebroken = new();
        public string Id => "wacht";
        public string Naam => "Wacht";
        public async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
        {
            Begonnen.TrySetResult();
            try { await Task.Delay(Timeout.Infinite, ct); }
            finally { Afgebroken.TrySetResult(); }
            return 0;
        }
    }

    [Test]
    public async Task NuStartenEnStoppen()
    {
        var map = Directory.CreateTempSubdirectory().FullName;
        var taak = new Wachter();
        var lus = new ReelStreamer.Server.TaakLoop(taak, new ReelStreamer.Server.PlannerOpslag(map), Microsoft.Extensions.Logging.Abstractions.NullLogger.Instance);
        using var stop = new CancellationTokenSource();
        var draait = lus.DraaiAsync(automatisch: false, stop.Token);

        lus.NuStarten();
        await taak.Begonnen.Task.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.That(lus.Status().Bezig, Is.True);
        lus.Stop();
        await taak.Afgebroken.Task.WaitAsync(TimeSpan.FromSeconds(5));
        Assert.That(lus.Status().Gestopt, Is.True);

        await stop.CancelAsync();
        await draait.WaitAsync(TimeSpan.FromSeconds(5));
        Directory.Delete(map, true);
    }
}

public class KoppelaarTests
{
    private sealed class NepWinkel : HttpMessageHandler
    {
        public int Vragen;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage verzoek, CancellationToken ct)
        {
            Vragen++;
            return Task.FromResult(new HttpResponseMessage { Content = new StringContent("""{"items":[{"id":1145350,"name":"Hades II"}]}""") });
        }
    }

    [Test]
    public async Task GeopendeGame_WordtMeteenGekoppeld_EnMaarEenKeer()
    {
        var map = Directory.CreateTempSubdirectory("koppel").FullName;
        using var index = new SpotIndex(map);
        SpotKop Spot(string id, string titel) => new(id, titel, "", "p", 2, [], 1000, DateTimeOffset.UtcNow, 7, true, "S");
        await index.BewaarAsync("free.pt", 10, [Spot("a@s", "Hades II v1.0"), Spot("b@s", "Hades.II.Repack")], []);
        var winkel = new NepWinkel();
        using var http = new HttpClient(winkel);
        var koppelaar = new ReelStreamer.Server.Koppelaar(new(http), new(http), new(http));

        await koppelaar.BijOpenenAsync(index, "a@s", default);
        await koppelaar.BijOpenenAsync(index, "a@s", default);
        await koppelaar.BijOpenenAsync(index, "b@s", default);

        Assert.That(winkel.Vragen, Is.EqualTo(1));
        Assert.That(index.Versies("a@s").Select(v => v.MessageId), Is.EqualTo(new[] { "b@s" }));
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}

public class FilmTabelUpgradeTests
{
    [Test]
    public async Task TabelUitVersie22_InSpotsDb_GaatNaarFilmsDb()
    {
        var map = Directory.CreateTempSubdirectory("upgrade").FullName;
        using (var oud = new SpotIndex(map))
            await oud.BewaarAsync("free.pt", 10, [new("a@s", "Heat 1995", "", "p", 0, ["z0"], 1000, DateTimeOffset.UtcNow, 7, true, "S")], []);
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        File.Delete(Path.Combine(map, "films.db"));
        using (var c = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={Path.Combine(map, "spots.db")};Pooling=False"))
        {
            c.Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = """
                CREATE TABLE spot_film (spotid TEXT PRIMARY KEY, parentspotid TEXT, soort TEXT, imdbid TEXT, tmdbid INTEGER, parenttmdbid INTEGER,
                  parentimdbid TEXT, serietmdbid INTEGER, seizoen INTEGER, aflevering INTEGER, zeker INTEGER NOT NULL, gezocht INTEGER NOT NULL);
                INSERT INTO spot_film (spotid, soort, tmdbid, zeker, gezocht) VALUES ('a@s', 'film', 949, 1, 1);
                """;
            cmd.ExecuteNonQuery();
        }

        using var index = new SpotIndex(map);

        Assert.That(index.SpotVanFilm("film", 949), Is.EqualTo("a@s"));
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}

public class KoppelTaakTests
{
    private sealed class Hapert : HttpMessageHandler
    {
        public int Vragen;
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage verzoek, CancellationToken ct) =>
            Task.FromResult(++Vragen == 1
                ? new HttpResponseMessage(System.Net.HttpStatusCode.ServiceUnavailable)
                : new HttpResponseMessage { Content = new StringContent("""{"release-groups":[{"id":"abc","score":100}]}""") });
    }

    [Test]
    public async Task Muziek_ProbeertOpnieuwAlsDeBronHapert()
    {
        var map = Directory.CreateTempSubdirectory("hapert").FullName;
        using var index = new SpotIndex(map);
        await index.BewaarAsync("free.pt", 10, [new("m@s", "Queen - Jazz", "", "p", 1, [], 1000, DateTimeOffset.UtcNow, 7, true, "S")], []);
        var bron = new Hapert();
        using var http = new HttpClient(bron);
        using var diensten = Microsoft.Extensions.DependencyInjection.ServiceCollectionContainerBuilderExtensions.BuildServiceProvider(
            Microsoft.Extensions.DependencyInjection.ServiceCollectionServiceExtensions.AddSingleton(new Microsoft.Extensions.DependencyInjection.ServiceCollection(), index));
        var taak = new ReelStreamer.Server.MuziekTaak(diensten, new ReelStreamer.Server.Koppelaar(new(http), new(http), new(http))) { Wachttijden = [TimeSpan.Zero] };

        var gedaan = await taak.RondeAsync(false, default);

        Assert.That((gedaan, bron.Vragen, index.IsOpgezocht("m@s")), Is.EqualTo((1, 2, true)));
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}
