using System.Net;
using System.Text.Json;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public sealed class MdbListRatingsTests
{
    private sealed class Handler(Func<HttpRequestMessage,HttpResponseMessage> antwoord):HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request,CancellationToken ct)=>Task.FromResult(antwoord(request));
    }
    private static HttpResponseMessage Json(string body)=>new(HttpStatusCode.OK){Content=new StringContent(body,System.Text.Encoding.UTF8,"application/json")};

    [Test]
    public void ParseHaaltImdbTomatoesEnPubliekUitRatingsArray()
    {
        using var doc=JsonDocument.Parse("""{"ratings":[{"source":"imdb","value":"7.8","score":78},{"source":"tomatoes","value":"91%","score":91},{"source":"audience","value":"83%","score":83},{"source":"metacritic","value":"80"}]}""");
        var result=MdbListRatings.Parse(doc.RootElement.GetProperty("ratings"));
        Assert.That(result,Is.EqualTo(new MdbListCijfers(7.8,91,83)));
        Assert.That(MdbListRatings.Parse(default),Is.EqualTo(new MdbListCijfers(null,null,null)));
    }

    [Test]
    public async Task VraagtEenmaalEnBewaartScoresEenDag()
    {
        var map=Directory.CreateTempSubdirectory("mdblist-cache-").FullName;var calls=0;
        try
        {
            var service=new MdbListRatings(map,()=>"test-secret",new Handler(req=>
            {
                calls++;Assert.That(req.RequestUri!.AbsolutePath,Is.EqualTo("/tmdb/movie/550/"));
                Assert.That(req.RequestUri.Query,Does.Contain("apikey=test-secret"));
                return Json("""{"ratings":[{"source":"imdb","score":82},{"source":"tomatoes","score":90}]}""");
            }));
            var first=await service.LeesAsync("film",550);var cached=await service.LeesAsync("film",550);
            Assert.That(first.Imdb,Is.EqualTo(8.2));Assert.That(cached.Critici,Is.EqualTo(90));Assert.That(calls,Is.EqualTo(1));
            var noKey=new MdbListRatings(map,()=>null,new Handler(_=>throw new AssertionException("Geen sleutel hoort geen request te sturen.")));
            Assert.That(await noKey.LeesAsync("serie",1),Is.EqualTo(new MdbListCijfers(null,null,null)));
        }
        finally{Directory.Delete(map,true);}
    }

    [Test]
    public async Task TomatometerBundeltTitelsEnGebruiktCacheAlleenMetSleutel()
    {
        var map = Directory.CreateTempSubdirectory("mdblist-tomatoes-").FullName;
        try
        {
            string? sleutel = "test-key";
            var calls = 0;
            using var service = new MdbListRatings(map, () => sleutel, new Handler(req =>
            {
                calls++;
                Assert.That(req.Method, Is.EqualTo(HttpMethod.Post));
                Assert.That(req.RequestUri!.AbsolutePath, Is.EqualTo("/rating/movie/tomatoes"));
                return Json("""{"ratings":[{"provider_id":"1","provider_rating":0},{"provider_id":2,"provider_rating":93}]}""");
            }));
            var titels = Enumerable.Range(1, 11)
                .Select(id => new FilmInfo(id, "film", "Film", null, null, null, null, null, null, null, []))
                .ToArray();
            var cijfers = await service.LeesTomatometerAsync([.. titels, titels[0]], default);
            Assert.That(cijfers[("film", 1)], Is.EqualTo(0));
            Assert.That(cijfers[("film", 2)], Is.EqualTo(93));
            Assert.That(cijfers[("film", 11)], Is.Null);
            Assert.That(calls, Is.EqualTo(2));

            Assert.That(await service.LeesTomatometerAsync(titels, default), Has.Count.EqualTo(11));
            sleutel = " ";
            Assert.That(await service.LeesTomatometerAsync(titels, default), Is.Empty);
            Assert.That(calls, Is.EqualTo(2));
        }
        finally { Directory.Delete(map, true); }
    }

    [Test]
    public async Task MDBListFoutLaatAlleCijfersLeeg()
    {
        var map=Directory.CreateTempSubdirectory("mdblist-fout-").FullName;
        try
        {
            var service=new MdbListRatings(map,()=>"bad-key",new Handler(_=>new(HttpStatusCode.TooManyRequests)));
            Assert.That(await service.LeesAsync("serie",42),Is.EqualTo(new MdbListCijfers(null,null,null)));
        }
        finally{Directory.Delete(map,true);}
    }

    [Test]
    public async Task TestSleutel_GebruiktTijdelijkeSleutelZonderCache()
    {
        var map=Directory.CreateTempSubdirectory("mdblist-test-key-").FullName;
        try
        {
            var service=new MdbListRatings(map,()=>"opgeslagen",new Handler(req=>
            {
                Assert.That(req.RequestUri!.Query,Does.Contain("apikey=tijdelijk-geheim").And.Not.Contain("opgeslagen"));
                return Json("{}");
            }));
            Assert.That(await service.TestSleutelAsync("tijdelijk-geheim"),Is.True);
        }
        finally{Directory.Delete(map,true);}
    }
}
