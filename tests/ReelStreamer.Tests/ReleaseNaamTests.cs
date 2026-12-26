using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Tests;

public class ReleaseNaamTests
{
    [TestCase("Spider-Man.No.Way.Home.2021.2160p.WEB-DL.x265", "Spider-Man No Way Home", 2021, "2160p", "WEB-DL", "H.265", "spider man no way home|2021")]
    [TestCase("Spider-Man No Way Home (2021) 1080p BluRay x264 NL subs", "Spider-Man No Way Home", 2021, "1080p", "BluRay", "H.264", "spider man no way home|2021")]
    [TestCase("1917 2019 1080p BluRay", "1917", 2019, "1080p", "BluRay", null, "1917|2019")]
    [TestCase("Blade Runner 2049 2017 4K HDR", "Blade Runner 2049", 2017, "2160p", null, null, "blade runner 2049|2017")]
    [TestCase("Amélie 2001 720p", "Amélie", 2001, "720p", null, null, "amelie|2001")]
    [TestCase("Fast & Furious 2009 1080p", "Fast & Furious", 2009, "1080p", null, null, "fast and furious|2009")]
    [TestCase("Een film zonder kenmerken", "Een film zonder kenmerken", null, null, null, null, "een film zonder kenmerken")]
    public void Film(string naam, string titel, int? jaar, string? res, string? bron, string? codec, string sleutel)
    {
        var r = ReleaseNaam.Lees(naam);
        Assert.Multiple(() =>
        {
            Assert.That(r.Titel, Is.EqualTo(titel));
            Assert.That(r.Jaar, Is.EqualTo(jaar));
            Assert.That(r.Resolutie, Is.EqualTo(res));
            Assert.That(r.Bron, Is.EqualTo(bron));
            Assert.That(r.Codec, Is.EqualTo(codec));
            Assert.That(r.Sleutel, Is.EqualTo(sleutel));
            Assert.That(r.IsSerie, Is.False);
        });
    }

    [TestCase("Top.Gear.S01E02.720p.HDTV", "Top Gear", 1, 2, "top gear|s01e02")]
    [TestCase("The Office US S05E14 1080p WEB", "The Office US", 5, 14, "the office us|s05e14")]
    [TestCase("Doctor Who 2005 S03 Complete", "Doctor Who", 3, null, "doctor who|s03")]
    [TestCase("Friends 3x07 NL", "Friends", 3, 7, "friends|s03e07")]
    [TestCase("De Mol - Seizoen 2 NL", "De Mol", 2, null, "de mol|s02")]
    [TestCase("Dark Season 3 Episode 4 1080p", "Dark", 3, 4, "dark|s03e04")]
    [TestCase("Flikken Maastricht Seizoen 12 Afl 5", "Flikken Maastricht", 12, 5, "flikken maastricht|s12e05")]
    // Echte spottitels waarbij het nummer los van het seizoen staat.
    [TestCase("The Bold And The Beautiful - S34-Ep.8398 - 1080p. AVI - WebRip - RTL-XL", "The Bold And The Beautiful", 34, 8398, "the bold and the beautiful|s34e8398")]
    [TestCase("Goede Tijden, Slechte Tijden - S31-Week 24-Ep 6423 - 1080p. AVI", "Goede Tijden, Slechte Tijden", 31, 6423, "goede tijden slechte tijden|s31e6423")]
    [TestCase("Black Mafia Family - Seizoen 3 (2024) afl 6 (van 10)", "Black Mafia Family", 3, 6, "black mafia family|s03e06")]
    [TestCase("Flikken Maastricht Seizoen 14 afl. 10. Wie met het zwaard omgaat...", "Flikken Maastricht", 14, 10, "flikken maastricht|s14e10")]
    [TestCase("The Blacklist Seizoen 9 afl. 21 1080p EN+NL subs", "The Blacklist", 9, 21, "the blacklist|s09e21")]
    [TestCase("Wisting Seizoen 01.E01. 1080p WEB-DL DD5.1 H264 (2019) NL Subs", "Wisting", 1, 1, "wisting|s01e01")]
    [TestCase("GTST - Seizoen 33 Afl. 6672 Ma 05 Dec. 2022 - 1080p. x264 MKV - RTL4", "GTST", 33, 6672, "gtst|s33e6672")]
    // Reeksen en hele seizoenen blijven een pakket.
    [TestCase("Castle Rock Seizoen 1 afl 1tm10(compleet) 1080p.HULU.WEB-DL", "Castle Rock", 1, null, "castle rock|s01")]
    [TestCase("The Bold And The Beautiful - S32-Ep.8186-8190 - 1080p. AVI", "The Bold And The Beautiful", 32, null, "the bold and the beautiful|s32")]
    [TestCase("Mr. Inbetween S01 afl. 1tm6.1080p.AMZN.WEB-DL", "Mr  Inbetween", 1, null, "mr inbetween|s01")]
    [TestCase("The Blacklist S07 Afl 11 , 12 , 13 en 14 NL subst", "The Blacklist", 7, null, "the blacklist|s07")]
    [TestCase("Normal.People.S01 afl.05 en 06.1080p.HULU", "Normal People", 1, null, "normal people|s01")]
    [TestCase("Star Trek Picard S01 Aflevering 01 t/m 05 1080p AMZN", "Star Trek Picard", 1, null, "star trek picard|s01")]
    [TestCase("B&B.Vol.Liefde.S03.E11tot.E15.DUTCH.1080p", "B&B Vol Liefde", 3, null, "b and b vol liefde|s03")]
    [TestCase("Destination Fear S2 EP08 & EP09", "Destination Fear", 2, null, "destination fear|s02")]
    [TestCase("Mr. Inbetween Seizoen 2 E1-E11(2019)", "Mr  Inbetween", 2, null, "mr inbetween|s02")]
    [TestCase("Ant Anstead Master Mechanic Seizoen 1 Compleet + Afl.3 los 1080p NL subs", "Ant Anstead Master Mechanic", 1, null, "ant anstead master mechanic|s01")]
    [TestCase("Kiss Me First Seizoen 1 (2018) 6 afl. 1080p WEB DD5.1", "Kiss Me First", 1, null, "kiss me first|s01")]
    [TestCase("Queen Of The South.S05 Episode 1 - 4 (NL-Subs)", "Queen Of The South", 5, null, "queen of the south|s05")]
    [TestCase("House.of.David.1080p.H.264 S01 Afl 1t/m3 NL Subs", "House of David", 1, null, "house of david|s01")]
    public void Serie(string naam, string titel, int seizoen, int? aflevering, string sleutel)
    {
        var r = ReleaseNaam.Lees(naam);
        Assert.Multiple(() =>
        {
            Assert.That(r.Titel, Is.EqualTo(titel));
            Assert.That(r.Seizoen, Is.EqualTo(seizoen));
            Assert.That(r.Aflevering, Is.EqualTo(aflevering));
            Assert.That(r.Sleutel, Is.EqualTo(sleutel));
        });
    }
}

public class GroeperenTests
{
    private string map = "";

    [SetUp] public void Begin() => map = Path.Combine(Path.GetTempPath(), "nzbs-groep-" + Guid.NewGuid().ToString("N"));

    [TearDown]
    public void Einde()
    {
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        if (Directory.Exists(map)) Directory.Delete(map, recursive: true);
    }

    private static SpotKop Kop(string id, string titel, int dagen, int cat = 0) =>
        new(id, titel, "", "p", cat, ["a9"], 1000, DateTimeOffset.UtcNow.AddDays(-dagen), 7, true, "S");

    [Test]
    public async Task Gegroepeerd_EenRijPerFilmMetAantalVersies()
    {
        using var index = new SpotIndex(map);
        await index.BewaarAsync("free.pt", 10, [
            Kop("1@s", "Dune 2021 1080p BluRay", 3),
            Kop("2@s", "Dune.2021.2160p.WEB-DL", 1),
            Kop("3@s", "Dune 1984 720p", 2),
            Kop("4@s", "Album 2021", 0, cat: 1),
            Kop("5@s", "Album 2021", 0, cat: 1),
        ], []);

        var g = index.Zoek(new SpotZoekVraag(Gegroepeerd: true));
        Assert.Multiple(() =>
        {
            Assert.That(g.Totaal, Is.EqualTo(3), "zelfde muziekalbum wordt over spots gegroepeerd");
            Assert.That(g.Spots.Single(s => s.MessageId == "2@s").Versies, Is.EqualTo(2), "nieuwste versie staat voor de groep");
            Assert.That(g.Spots.Single(s => s.Groep == "muziek|album 2021").Versies, Is.EqualTo(2), "albums worden samengevoegd");
            Assert.That(g.Spots.Any(s => s.MessageId == "1@s"), Is.False);
            Assert.That(index.Zoek(new SpotZoekVraag()).Totaal, Is.EqualTo(5), "zonder groeperen alles");
            Assert.That(index.Zoek(new SpotZoekVraag(Groep: "dune|2021")).Spots.Select(s => s.MessageId), Is.EqualTo(new[] { "2@s", "1@s" }));
        });
    }

    [Test]
    public async Task PerSerie_EenRijPerSerie_SamenMetAndereFilters()
    {
        using var index = new SpotIndex(map);
        await index.BewaarAsync("free.pt", 10, [
            Kop("1@s", "Show S01E01 1080p", 3),
            Kop("2@s", "Show S02E01 720p", 1),
            Kop("3@s", "Ander S01E01 1080p", 2),
        ], []);

        var alles = index.Zoek(new SpotZoekVraag(Gegroepeerd: true, PerSerie: true));
        var gezocht = index.Zoek(new SpotZoekVraag(Tekst: "1080p", Gegroepeerd: true, PerSerie: true));
        Assert.Multiple(() =>
        {
            Assert.That(alles.Totaal, Is.EqualTo(2));
            Assert.That(alles.Spots.Select(s => (s.MessageId, s.Versies)), Is.EqualTo(new[] { ("2@s", 2), ("3@s", 1) }));
            Assert.That(gezocht.Spots.Select(s => s.MessageId), Is.EqualTo(new[] { "3@s", "1@s" }));
        });
    }

    [Test]
    public async Task ExtraFilters_ZoekenInAlleSpots()
    {
        using var index = new SpotIndex(map);
        await index.BewaarAsync("free.pt", 10, [
            Kop("1@s", "Film A 2160p", 3),
            Kop("2@s", "Film B 4K Remux", 2),
            Kop("3@s", "Film C 1080p", 0),
        ], []);
        int Totaal(params string[] extra) => index.Zoek(new SpotZoekVraag(PerPagina: 1, Extra: extra)).Totaal;

        Assert.Multiple(() =>
        {
            Assert.That(Totaal("2160p"), Is.EqualTo(2));
            Assert.That(Totaal("2160p", "1080p"), Is.EqualTo(3));
            Assert.That(Totaal("groot"), Is.EqualTo(0));
            Assert.That(Totaal("24u"), Is.EqualTo(1));
            Assert.That(Totaal("onbekend'; DROP TABLE spots;--"), Is.EqualTo(3));
            Assert.That(index.Zoek(new SpotZoekVraag(Gegroepeerd: true, Extra: ["2160p"])).Totaal, Is.EqualTo(2));
        });
    }

    [Test]
    public async Task OudeDatabase_KrijgtGroepBijOpenen()
    {
        using (var index = new SpotIndex(map))
            await index.BewaarAsync("free.pt", 10, [Kop("1@s", "Dune 2021 1080p", 1)], []);
        using (var c = new Microsoft.Data.Sqlite.SqliteConnection($"Data Source={Path.Combine(map, "spots.db")};Pooling=false"))
        {
            c.Open();
            using var cmd = c.CreateCommand();
            cmd.CommandText = "UPDATE spots SET groep = NULL";
            cmd.ExecuteNonQuery();
        }
        using var opnieuw = new SpotIndex(map);
        Assert.That(opnieuw.Zoek(new SpotZoekVraag()).Spots[0].Groep, Is.EqualTo("dune|2021"));
    }
}
