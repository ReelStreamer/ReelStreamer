using System.IO.Compression;
using System.Net;
using System.Text.Json;
using System.Xml.Linq;
using Microsoft.AspNetCore.Mvc.Testing;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class CatalogusTests
{
    private sealed class Bron : HttpMessageHandler
    {
        public int Aantal { get; private set; }

        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
        {
            Aantal++;
            var json = request.RequestUri!.AbsolutePath.EndsWith("/search/movie")
                ? """{"results":[{"id":42}]}"""
                : """{"id":42,"title":"Testfilm","release_date":"2022-01-01","genres":[],"poster_path":"/film.jpg","overview":"A & B"}""";
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(json) });
        }
    }

    [Test]
    public async Task LeestMetadataZonderNieuweExterneVerzoeken()
    {
        var map = Directory.CreateTempSubdirectory();
        try
        {
            using var bron = new Bron();
            using var tmdb = new ReelStreamer.Core.Metadata.Tmdb(map.FullName, () => "test", () => "nl-NL", bron);
            await tmdb.ZoekAsync("Testfilm 2022");
            var voor = bron.Aantal;
            var lijst = tmdb.VoorCatalogus([("1", "Testfilm 2022"), ("2", "Onbekend")], new Dictionary<string,string>(), default);
            Assert.That(lijst.Count, Is.EqualTo(1));
            Assert.That(bron.Aantal, Is.EqualTo(voor));
            var xml = XElement.Parse(CatalogusRoutes.Nfo(false, "Testfilm", 2022, lijst["1"]));
            Assert.That(xml.Element("thumb")!.Value, Is.EqualTo("https://image.tmdb.org/t/p/w342/film.jpg"));
            Assert.That(xml.Element("plot")!.Value, Is.EqualTo("A & B"));
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            map.Delete(true);
        }
    }

    [Test]
    public void NfoBevatDeSpotdatumZodatJellyfinDaaropSorteert()
    {
        var datum = new DateTimeOffset(2024, 3, 17, 10, 0, 0, TimeSpan.Zero);
        var xml = XElement.Parse(CatalogusRoutes.Nfo(false, "Testfilm", 2022, null, datum));
        Assert.That(xml.Element("dateadded")!.Value, Is.EqualTo("2024-03-17 10:00:00"));
    }

    [Test]
    public async Task PostersAlleenOpVerzoekUitCache()
    {
        var map = Directory.CreateTempSubdirectory();
        try
        {
            var cache = new AfbeeldingCache(map.FullName, () => throw new Exception(), () => throw new Exception(), () => null);
            byte[] beeld = [255, 216, 255, 224, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
            await cache.BewaarPosterAsync("oud", beeld);
            var blok = new CatalogusBlok(1, "series", 1, 1, [new("nieuw", "Serie", "serie", null, "<tvshow/>",
                [new("oud", "Serie", 1, 1, null, 0, default)])]);
            using var oud = new ZipArchive(new MemoryStream(CatalogusRoutes.PakIn(blok)));
            Assert.That(oud.Entries.Count, Is.EqualTo(1));
            using var zip = new ZipArchive(new MemoryStream(CatalogusRoutes.PakIn(blok, cache)));
            Assert.That(zip.GetEntry("posters/0")!.Length, Is.EqualTo(beeld.Length));
        }
        finally { map.Delete(true); }
    }

    [Test]
    public async Task Geeft500EnDaarnaEen()
    {
        var map = Directory.CreateTempSubdirectory();
        try
        {
            using (var index = new SpotIndex(map.FullName))
            {
                var spots = Enumerable.Range(1, 501).Select(i => new SpotKop($"{i}@spot", $"Testfilm{i} 2020 1080p",
                    "", "P", 0, ["a9", "z0"], 1000, DateTimeOffset.UtcNow, 7, true, "S")).ToList();
                foreach (var nr in new[] { 1, 2 })
                    spots.Add(new($"serie{nr}@spot", $"Testshow S02E0{nr} 1080p", "", "P", 0,
                        ["a9", "z1"], 1000, DateTimeOffset.UtcNow, 7, true, "S"));
                await index.BewaarAsync("free.pt", 501, spots, []);
            }
            await using var fabriek = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
            {
                b.UseSetting("Data", map.FullName);
                b.UseSetting("SpotSyncMinuten", "0");
            });
            using var client = fabriek.CreateClient();
            const string pad = "/api/spots/catalogus.zip?soort=films&pagina=";
            using var fout = await client.GetAsync(pad + "1&aantal=501");
            Assert.That(fout.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
            using var series = new ZipArchive(new MemoryStream(await client.GetByteArrayAsync(
                "/api/spots/catalogus.zip?soort=series&pagina=1&aantal=500")));
            using var json = series.GetEntry("catalogus.json")!.Open();
            var lijst = JsonSerializer.Deserialize(json, CatalogusJson.Default.CatalogusBlok)!;
            Assert.That(lijst.Titels.Single().Afleveringen!.Select(a => a.Aflevering), Is.EqualTo(new[] { 1, 2 }));
            var ids = new HashSet<string>();
            foreach (var nr in new[] { 1, 2 })
            {
                var bytes = await client.GetByteArrayAsync(pad + nr + "&aantal=500");
                using var zip = new ZipArchive(new MemoryStream(bytes));
                using var bestand = zip.GetEntry("catalogus.json")!.Open();
                var blok = JsonSerializer.Deserialize(bestand, CatalogusJson.Default.CatalogusBlok)!;
                Assert.That(blok.Titels.Count, Is.EqualTo(nr == 1 ? 500 : 1));
                foreach (var rij in blok.Titels)
                {
                    Assert.That(ids.Add(rij.MessageId), Is.True);
                    Assert.That(XElement.Parse(rij.Nfo).Name.LocalName, Is.EqualTo("movie"));
                }
            }
            Assert.That(ids.Count, Is.EqualTo(501));
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            map.Delete(true);
        }
    }
}
