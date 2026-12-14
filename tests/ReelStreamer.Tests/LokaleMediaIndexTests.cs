extern alias media;
using media::ReelStreamer.Plugins.LokaleMedia;

namespace ReelStreamer.Tests;

public class LokaleMediaIndexTests
{
    [Test]
    public async Task Indexeert_EnEenKapotteMapHoudtDeRestNietTegen()
    {
        var map = Directory.CreateTempSubdirectory("index-").FullName;
        try
        {
            Directory.CreateDirectory(Path.Combine(map, "Titel"));
            await File.WriteAllTextAsync(Path.Combine(map, "Titel", "boek.epub"), "x");
            await File.WriteAllTextAsync(Path.Combine(map, "Titel", "rest.par2"), "x");
            var regels = Regels.Alle(s => s switch { "boeken" => map, "apps" => Path.Combine(map, "weg"), _ => null });
            var uit = await new MediaIndex(TimeSpan.FromMinutes(1)).LeesAsync(regels, false, default);
            Assert.That(uit.Select(m => m.Soort), Is.EqualTo(new[] { "Boeken", "Apps" }));
            Assert.That(uit[0].Bestanden.Single().Pad, Is.EqualTo(Path.Combine("Titel", "boek.epub")));
            Assert.That(uit[1].Fout, Is.Not.Null);
        }
        finally { Directory.Delete(map, true); }
    }
}

public class LokaleMediaSpotSoortTests
{
    [TestCase(0, "z0", "films")]
    [TestCase(0, "z1", "series")]
    [TestCase(0, "z2", "Boeken")]
    [TestCase(0, "z3", "Erotiek")]
    [TestCase(1, "z0", "muziek")]
    [TestCase(2, "z0", "Spellen")]
    [TestCase(3, "z0", "Apps")]
    public void Categorie_bepaalt_de_map(int categorie, string sub, string soort)
        => Assert.That(SpotSoort.Van(categorie, ["a00", sub]), Is.EqualTo(soort));

    [TestCase("films", "The Twist (2026)", "The.Twist.2026.1080p.mkv", "The Twist (2026)")]
    [TestCase("series", "Devs", "Devs.S01E02.1080p.mkv", "Devs/Season 01")]
    [TestCase("Boeken", "Kookboek: Zomer/Herfst", "kookboek.epub", "Kookboek ZomerHerfst")]
    public void Submap_volgt_de_soort(string soort, string titel, string bestand, string verwacht)
        => Assert.That(SpotSoort.Submap(soort, titel, [bestand]), Is.EqualTo(verwacht));
}

public class LokaleMediaMapWachtTests
{
    [Test]
    public async Task Kapotte_map_slaapt_en_wordt_vanzelf_weer_actief()
    {
        var stuk = true;
        var wacht = new MapWacht(_ => stuk ? "stuk" : null);
        await wacht.ControleerAsync(["/films"]);
        Assert.That(wacht.Slaapt("/films"), Is.EqualTo("stuk"));
        stuk = false;
        await wacht.ControleerAsync(["/films"]);
        Assert.That(wacht.Slaapt("/films"), Is.Null);
    }

    [Test]
    public async Task Hangende_map_houdt_de_controle_niet_op()
    {
        using var los = new ManualResetEventSlim();
        var wacht = new MapWacht(_ => { los.Wait(); return null; }, TimeSpan.FromMilliseconds(50));
        await wacht.ControleerAsync(["/nas"]);
        Assert.That(wacht.Slaapt("/nas"), Is.EqualTo("De map reageert niet."));
        los.Set();
    }
}
