extern alias media;
using media::ReelStreamer.Plugins.LokaleMedia;

namespace ReelStreamer.Tests;

public class LokaleMediaTests
{
    private string map = "";

    [SetUp] public void Begin() => map = Directory.CreateTempSubdirectory("lokalemedia").FullName;
    [TearDown] public void Einde() => Directory.Delete(map, true);

    [TestCase("The Twist (2026)", "The.Twist.2026.1080p.mkv", "films", "The Twist (2026)")]
    [TestCase("Devs", "Devs.S01E02.1080p.mkv", "series", "Devs/Season 01")]
    [TestCase("Adele - 25", "01 Hello.flac", "muziek", "Adele/25")]
    public void Voorstel_volgt_de_soort(string titel, string bestand, string soort, string doel)
        => Assert.That(Voorstel.Maak(titel, [bestand]), Is.EqualTo((soort, doel)));

    [TestCase("film.mkv", true)]
    [TestCase("film.nl.srt", true)]
    [TestCase("film-sample.mkv", false)]
    [TestCase("setup.exe", false)]
    [TestCase("film.par2", false)]
    public void Alleen_media_gaat_mee(string naam, bool verwacht) => Assert.That(Voorstel.IsMedia(naam), Is.EqualTo(verwacht));

    [TestCase("../buiten")]
    [TestCase("/etc")]
    [TestCase("a/../../b")]
    [TestCase("")]
    [TestCase("C:\\x")]
    public void Doelmap_blijft_binnen_de_hoofdmap(string invoer) => Assert.That(Verplaatser.Doelmap(map, invoer), Is.Null);

    [Test]
    public void Eigen_soorten_worden_gelezen_en_herkend()
    {
        var regels = Regels.Lees($"Audio DTS={map}; Apps Windows={map}; kapot; films={map}; X=relatief");
        Assert.That(regels.Select(r => r.Naam), Is.EqualTo(new[] { "Audio DTS", "Apps Windows" }));
        Assert.That(Regels.Passend(regels, "Concert 2026 DTS", [])?.Naam, Is.EqualTo("Audio DTS"));
        Assert.That(Regels.Passend(regels, "Gewone film", ["film.mkv"]), Is.Null);
    }

    [Test]
    public void Eigen_soort_neemt_alles_mee_met_submappen()
    {
        var download = new Download("x", "Programma", null, [new("setup.exe", Path.Combine(map, "p", "setup.exe"), 1), new("a.dll", Path.Combine(map, "p", "bin", "a.dll"), 1)]);
        var doel = Path.Combine(map, "apps");

        Assert.That(Plan.Maak(download, doel, true).Select(s => s.Doelmap), Is.EqualTo(new[] { doel, Path.Combine(doel, "bin") }));
        Assert.That(Plan.Maak(download, doel, false), Is.Empty);
    }

    [Test]
    public async Task Verplaatsen_haalt_de_bron_weg_en_overschrijft_niet()
    {
        var bron = Path.Combine(map, "film.mkv");
        await File.WriteAllTextAsync(bron, "nieuw");
        var doel = Verplaatser.Doelmap(map, "Titel (2026)")!;
        Assert.That(Verplaatser.Controleer([new Stap(bron, 5, doel)]), Is.Null);

        await Verplaatser.VerplaatsAsync(bron, doel, _ => { }, default);
        Assert.That(File.Exists(bron), Is.False);
        Assert.That(await File.ReadAllTextAsync(Path.Combine(doel, "film.mkv")), Is.EqualTo("nieuw"));

        await File.WriteAllTextAsync(bron, "ander");
        Assert.That(Verplaatser.Controleer([new Stap(bron, 5, doel)]), Does.StartWith("Bestaat al"));
        Assert.ThrowsAsync<IOException>(() => Verplaatser.VerplaatsAsync(bron, doel, _ => { }, default));
        Assert.That(File.Exists(bron), Is.True);
        Assert.That(await File.ReadAllTextAsync(Path.Combine(doel, "film.mkv")), Is.EqualTo("nieuw"));
    }
}
