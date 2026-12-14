using System.Net;
using ReelStreamer.Core.Metadata;

namespace ReelStreamer.Tests;

public class TmdbPersoonTests
{
    private sealed class Nep : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage vraag, CancellationToken ct)
        {
            var bio = vraag.RequestUri!.Query.Contains("en-US") ? "Actor." : "";
            var json = $$$"""
                {"name":"Iemand","biography":"{{{bio}}}","known_for_department":"Acting","combined_credits":{"cast":[
                  {"id":1,"title":"Klein","vote_count":5,"release_date":"2001-02-03"},
                  {"id":2,"title":"Groot","vote_count":500},
                  {"id":2,"title":"Groot","vote_count":500},
                  {"id":3,"name":"Praatshow","vote_count":900,"genre_ids":[10767]}]}}
                """;
            return Task.FromResult(new HttpResponseMessage(HttpStatusCode.OK) { Content = new StringContent(json) });
        }
    }

    [Test]
    public async Task Bekendste_titels_eerst_en_engelse_biografie_als_terugval()
    {
        var map = Directory.CreateTempSubdirectory("persoon").FullName;
        using var tmdb = new Tmdb(map, () => "sleutel", () => "nl-NL", new Nep());
        var p = await tmdb.PersoonAsync(7);
        Assert.That(p.Biografie, Is.EqualTo("Actor."));
        Assert.That(p.BekendVan.Select(v => v.Titel), Is.EqualTo(new[] { "Groot", "Klein" }));
        Assert.That(p.BekendVan[1].Jaar, Is.EqualTo(2001));
        Directory.Delete(map, true);
    }
}
