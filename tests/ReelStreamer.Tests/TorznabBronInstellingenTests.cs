extern alias torznab;

using System.Text.Json;
using TorznabBronInstellingen = torznab::TorznabBronInstellingen;

namespace ReelStreamer.Tests;

public sealed class TorznabBronInstellingenTests
{
    [TestCase("http://bitmagnet:3333", "/torznab/api")]
    [TestCase("http://bitmagnet:3333/torznab/", "/torznab/api")]
    [TestCase("http://bitmagnet:3333/zoek/torznab/api?limit=20", "/zoek/torznab/api")]
    public void BitmagnetZoektZonderApiSleutel(string adres, string pad)
    {
        var instellingen = new Dictionary<string, JsonElement>
        {
            ["bron1Type"] = JsonSerializer.SerializeToElement("Bitmagnet"),
            ["bron1Url"] = JsonSerializer.SerializeToElement(adres),
        };

        var bron = TorznabBronInstellingen.Lees(instellingen, 1)!;
        var zoekUrl = TorznabBronInstellingen.MaakZoekUrl(bron, "test film");
        var query = System.Web.HttpUtility.ParseQueryString(zoekUrl.Query);
        Assert.Multiple(() =>
        {
            Assert.That(bron.Naam, Is.EqualTo("Bitmagnet"));
            Assert.That(zoekUrl.AbsolutePath, Is.EqualTo(pad));
            Assert.That(query["apikey"], Is.Null);
            Assert.That(query["t"], Is.EqualTo("search"));
            Assert.That(query["q"], Is.EqualTo("test film"));
            Assert.That(query["limit"], Is.EqualTo(adres.Contains('?') ? "20" : null));
        });
    }

    [TestCase("Torznab")]
    [TestCase("Prowlarr (alle indexers)")]
    public void BestaandeBronVereistApiSleutel(string type)
    {
        var instellingen = new Dictionary<string, JsonElement>
        {
            ["bron1Type"] = JsonSerializer.SerializeToElement(type),
            ["bron1Url"] = JsonSerializer.SerializeToElement("https://indexer.example"),
        };

        Assert.That(TorznabBronInstellingen.Lees(instellingen, 1), Is.Null);
    }
}
