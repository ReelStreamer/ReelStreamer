using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Tests;

public class FilmTaalTests
{
    [TestCase("Dogville (2003)", "|a9|c6|z0|", true)]
    [TestCase("Dogville (2003)", "|a9|c1|c3|z0|", true)]
    [TestCase("Dogville (2003)", "|a9|c11|z0|", true)]
    [TestCase("Dogville (2003)", "|a9|c10|c12|z0|", false)]
    [TestCase("Dogville (2003)", "|a9|z0|", false)]
    [TestCase("Dogville.2003.1080p.BluRay.X265.UK.NL.Sub", "|a9|z0|", true)]
    [TestCase("Model.Citizen.2026.1080p.WEB-DL.H.264-GP-M-NLsubs", "|a9|z0|", true)]
    [TestCase("Hoogvliegers (2008) Nederlands gesproken", "|a9|z0|", true)]
    [TestCase("Hoogvliegers (2008) Nederlands ondertiteld", "|a9|z0|", true)]
    [TestCase("Rambo III (1988) no subs", "|a9|c1|z0|", false)]
    [TestCase("Rambo III (1988) geen NL subs", "|a9|z0|", false)]
    [TestCase("Finland Submarine 2020", "|a9|z0|", false)]
    public void Nederlands(string titel, string subcats, bool verwacht) => Assert.That(FilmTaal.IsNederlands(titel, subcats), Is.EqualTo(verwacht));

    [Test]
    public async Task EenNederlandseVersieGaatVoor()
    {
        var map = Directory.CreateTempSubdirectory("taal").FullName;
        using (var index = new SpotIndex(map))
        {
            var nu = DateTimeOffset.UtcNow;
            SpotKop Spot(string id, string titel, int dagen, params string[] cats) => new(id, titel, "", "p", 0, [.. cats, "z0"], 1000, nu.AddDays(-dagen), 7, true, "S");
            await index.BewaarAsync("free.pt", 10, [Spot("en@s", "Dogville 2003 1080p", 0, "a9"), Spot("schijf@s", "Dogville 2003 COMPLETE BLURAY", 1, "a6", "c6"),
                Spot("nl@s", "Dogville 2003 720p", 2, "a9", "c6"), Spot("nloud@s", "Dogville 2003 480p", 3, "a9", "c1"),
                Spot("los@s", "Solo 2001 1080p", 4, "a9"), Spot("los2@s", "Solo 2001 720p", 5, "a9"), Spot("dvd@s", "Solo 2001 DVD9", 6, "a10", "c6"),
                Spot("mayhem@s", "Mayhem 2023 1080p", 7, "a9"), Spot("turtles@s", "Teenage Mutant Ninja Turtles Mutant Mayhem 2023 1080p", 8, "a9", "c6"),
                Spot("kaal@s", "Zomer 1080p", 9, "a9"), Spot("kaalnl@s", "Zomer 720p", 10, "a9", "c6"),
                Spot("iso@s", "Zombi 2 1979 DVD9", 11, "a10"), Spot("zen@s", "Zombie Flesh Eaters 1979 1080p", 12, "a9"), Spot("znl@s", "Zombie Flesh Eaters 1979 720p", 13, "a9", "c6")], []);
            foreach (var id in new[] { "iso@s", "zen@s", "znl@s" }) await index.ZetFilmAsync(new(id, "film", 66));
            foreach (var id in new[] { "mayhem@s", "turtles@s" }) await index.ZetFilmAsync(new(id, "film", 55));

            Assert.That(index.BesteVersie("en@s", "Dogville 2003 1080p", "|a9|z0|", null), Is.EqualTo("nl@s"), "de nieuwste gewone met Nederlands");
            Assert.That(index.BesteVersie("schijf@s", "Dogville 2003 COMPLETE BLURAY", "|a6|c6|z0|", null), Is.EqualTo("nl@s"), "ook voor een schijf");
            Assert.That(index.BesteVersie("nloud@s", "Dogville 2003 480p", "|a9|c1|z0|", null), Is.EqualTo("nloud@s"), "al Nederlands blijft staan");
            Assert.That(index.BesteVersie("los@s", "Solo 2001 1080p", "|a9|z0|", null), Is.EqualTo("los@s"), "zonder Nederlandse gewone versie verandert er niets");
            Assert.That(index.BesteVersie("dvd@s", "Solo 2001 DVD9", "|a10|c6|z0|", null), Is.EqualTo("los@s"), "speelbaar gaat voor een schijf met Nederlands");
            Assert.That(index.BesteVersie("mayhem@s", "Mayhem 2023 1080p", "|a9|z0|", 55), Is.EqualTo("mayhem@s"), "een foute koppeling wisselt niet van film");
            Assert.That(index.BesteVersie("kaal@s", "Zomer 1080p", "|a9|z0|", null), Is.EqualTo("kaal@s"), "zonder jaar kan het een andere film zijn");
            Assert.That(index.BesteVersie("iso@s", "Zombi 2 1979 DVD9", "|a10|z0|", 66), Is.EqualTo("znl@s"), "een schijf mag via de koppeling, Nederlands eerst");
        }
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}
