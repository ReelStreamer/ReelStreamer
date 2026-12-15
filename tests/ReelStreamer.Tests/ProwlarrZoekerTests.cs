extern alias torznab;

using System.Net;
using ProwlarrZoeker = torznab::ProwlarrZoeker;
using TorznabBron = torznab::TorznabBron;

namespace ReelStreamer.Tests;

public sealed class ProwlarrZoekerTests
{
    [TestCase("\"torrent\"")]
    [TestCase("2")]
    public async Task LeestTorrentMetOntbrekendeGetallen(string protocol)
    {
        using var http = new HttpClient(new AntwoordHandler(HttpStatusCode.OK, $$"""
            [null, {"protocol":{{protocol}},"title":"Testfilm","downloadUrl":"https://indexer.example/download",
                "seeders":0,"leechers":null,"size":null,"imdbId":null,"categories":[null,{"id":2000}]}]
            """));
        var bron = new TorznabBron("Prowlarr", new Uri("http://prowlarr:9696"), "test-sleutel", "Prowlarr");

        var antwoord = await ProwlarrZoeker.ZoekAsync(http, bron, "test", CancellationToken.None);

        Assert.That(antwoord.Fout, Is.Null);
        var treffer = antwoord.Resultaten.Single();
        Assert.Multiple(() =>
        {
            Assert.That(treffer.Titel, Is.EqualTo("Testfilm"));
            Assert.That(treffer.Seeders, Is.Zero);
            Assert.That(treffer.Leechers, Is.Null);
            Assert.That(treffer.Grootte, Is.Null);
            Assert.That(treffer.Soort, Is.EqualTo("film"));
        });
    }

    [TestCase(HttpStatusCode.Unauthorized)]
    [TestCase(HttpStatusCode.Forbidden)]
    public async Task MeldtGeweigerdeToegangAlsProbleemMetDeApiSleutel(HttpStatusCode status)
    {
        using var http = new HttpClient(new AntwoordHandler(status));
        var bron = new TorznabBron("Prowlarr", new Uri("http://prowlarr:9696"), "test-sleutel", "Prowlarr");

        var antwoord = await ProwlarrZoeker.ZoekAsync(http, bron, "test", CancellationToken.None);

        Assert.That(antwoord.Fout, Does.Contain("API-sleutel"));
    }

    private sealed class AntwoordHandler(HttpStatusCode status, string inhoud = "") : HttpMessageHandler
    {
        protected override Task<HttpResponseMessage> SendAsync(HttpRequestMessage request, CancellationToken cancellationToken)
            => Task.FromResult(new HttpResponseMessage(status) { Content = new StringContent(inhoud) });
    }
}
