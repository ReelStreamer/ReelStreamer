extern alias ondertitels;

using ondertitels::ReelStreamer.Plugins.Ondertitels;

namespace ReelStreamer.Tests;

public class OndertitelArchiefTests
{
    private string map = "";

    [SetUp] public void Begin() => map = Directory.CreateTempSubdirectory("ondertitelarchief").FullName;
    [TearDown] public void Einde() => Directory.Delete(map, true);

    [Test]
    public void Gebruikte_ondertitel_komt_terug_bij_dezelfde_film()
    {
        var vraag = new Zoekvraag("Film", 2026, Release: "Film.2026.1080p.mkv");
        var archief = new OndertitelArchief(map);
        archief.Onthoud(vraag, [new Gevonden("os:1", "nl", "Film NL", 5, "opensubtitles")]);
        archief.Bewaar("os:1", "WEBVTT");

        var zelfde = new OndertitelArchief(map).Lees(vraag, ["nl"]);
        Assert.That(zelfde, Has.Count.EqualTo(1));
        Assert.That(zelfde[0].ZelfdeRelease);
        Assert.That(archief.Haal(zelfde[0].G.Id), Is.EqualTo("WEBVTT"));
        Assert.That(archief.Lees(vraag with { Release = "anders.mkv" }, ["nl"])[0].ZelfdeRelease, Is.False);
        Assert.That(archief.Lees(vraag with { Seizoen = 1, Aflevering = 2 }, ["nl"]), Is.Empty);
        Assert.That(archief.Haal("bw:../../x-y"), Is.Null);
    }
}
