using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Tests;

public class FilmVersieTests
{
    [TestCase("Rambo-Complete Collection (1982-2019) 1080P x265 DD5.1-7.1", true)]
    [TestCase("Kingsman Complete 3 Movie Collection 2014-2021", true)]
    [TestCase("Johnny English Trilogy (2003-2018) UHD (2025)", true)]
    [TestCase("Star Trek (14 films) - mp4 - dutch subs", true)]
    [TestCase("De James Bond Collectie", true)]
    [TestCase("Rambo Collection 4/5 Rambo (2008)", false)]
    [TestCase("X-Men Complete 13 Movie Collection 2000-2020 9 van 13", false)]
    [TestCase("[COLLECTION] Logan (2017) [UHD] [NL] [REMUX]", false)]
    [TestCase("Avatar The Way of Water (2022) Collectors Edition BluRay 2160p", false)]
    [TestCase("Skyfire (2019-2020) - 1080p WEB DL -", false)]
    [TestCase("The Zone of Interest 2024 - 1920x1080 H264", false)]
    [TestCase("The Bounty (1984 film)", false)]
    [TestCase("The 4:30 Movie 2024", false)]
    [TestCase("Rambo (2008)", false)]
    public void Verzameling(string titel, bool verwacht) => Assert.That(FilmVersie.IsVerzameling(titel), Is.EqualTo(verwacht));

    [TestCase("RAMBO III 3D blu-ray- JFC (no subs)", "|a6|z0|", true)]
    [TestCase("The.Goldfinger.2023.COMPLETE.BLURAY-BDA", "|a6|z0|", true)]
    [TestCase("Rambo III (1988)", "|a3|z0|", true)]
    [TestCase("Rambo III 1988 REMASTERED 720p BluRay X264-AMIABLE", "|a9|z0|", false)]
    [TestCase("Isolation 2005 1080p", "|a9|z0|", false)]
    public void Schijf(string titel, string subcats, bool verwacht) => Assert.That(FilmVersie.IsSchijf(titel, subcats), Is.EqualTo(verwacht));

    [Test]
    public async Task EenGewoneVersieGaatVoorEenSchijf()
    {
        var map = Directory.CreateTempSubdirectory("versie").FullName;
        using (var index = new SpotIndex(map))
        {
            var nu = DateTimeOffset.UtcNow;
            SpotKop Spot(string id, string titel, int dagen) => new(id, titel, "", "p", 0, ["a9", "z0"], 1000, nu.AddDays(-dagen), 7, true, "S");
            await index.BewaarAsync("free.pt", 10, [Spot("3d@s", "RAMBO III 3D blu-ray- JFC (no subs)", 0), Spot("alles@s", "Rambo Complete Collection (1982-2019)", 1),
                Spot("nieuw@s", "Rambo 3 - 1988 - x265", 2), Spot("oud@s", "Rambo III 1988 720p", 3), Spot("alleen@s", "Solo 2001 COMPLETE BLURAY", 4),
                Spot("fout@s", "Too Late 2021 1080p", 5), Spot("dvd@s", "Never Too Late (2020) Retail DVD9", 6)], []);
            foreach (var id in new[] { "alles@s", "nieuw@s", "oud@s" }) await index.ZetFilmAsync(new(id, "film", 1370));

            Assert.That(index.GewoneVersie("3d@s", "RAMBO III 3D blu-ray- JFC (no subs)", "|a9|z0|", 1370), Is.EqualTo("nieuw@s"));
            Assert.That(index.GewoneVersie("oud@s", "Rambo III 1988 720p", "|a9|z0|", 1370), Is.EqualTo("oud@s"), "een gewone versie blijft");
            Assert.That(index.GewoneVersie("alleen@s", "Solo 2001 COMPLETE BLURAY", "|a9|z0|", null), Is.EqualTo("alleen@s"), "zonder andere versie blijft de film staan");
            await index.ZetFilmAsync(new("fout@s", "film", 77));
            Assert.That(index.GewoneVersie("dvd@s", "Never Too Late (2020) Retail DVD9", "|a10|z0|", 77), Is.EqualTo("dvd@s"), "een ander jaar is een andere film");
            Assert.That(index.Versies("oud@s").Select(v => v.MessageId), Is.EqualTo(new[] { "nieuw@s" }), "een verzamelpakket is geen andere versie");
        }
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}
