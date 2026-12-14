extern alias media;

using media::ReelStreamer.Plugins.LokaleMedia;

namespace ReelStreamer.Tests;

public class LokaalOverzichtTests
{
    [Test]
    public void LokaleAfleveringGebruiktSeizoensposterEnGeenLosMetadatabestand()
    {
        var map = Directory.CreateTempSubdirectory("lokale-poster-").FullName;
        try
        {
            const string aflevering = "All.Her.Fault.S01E01.mkv";
            var poster = Path.Combine(map, "season01-poster.jpg");
            File.WriteAllBytes(Path.Combine(map, aflevering), []);
            File.WriteAllBytes(Path.Combine(map, "All.Her.Fault.S01E01-thumb.jpg"), []);
            File.WriteAllBytes(poster, []);
            List<Regel> mappen = [new("Series", map)];

            Assert.That(LokaalOverzicht.VindPoster(mappen, "Series", aflevering), Is.EqualTo(poster));
            Assert.That(LokaalOverzicht.VindPoster(mappen, "Series", "season01-poster.jpg"), Is.Null);
            Assert.That(LokaalOverzicht.VindPoster([], "Series", aflevering), Is.Null);
        }
        finally { Directory.Delete(map, true); }
    }

    [Test]
    public void Alleen_bestanden_binnen_de_eigen_map()
    {
        var basis = Directory.CreateTempSubdirectory("overzicht").FullName;
        var films = Directory.CreateDirectory(Path.Combine(basis, "films")).FullName;
        File.WriteAllText(Path.Combine(films, "a.mkv"), "x");
        File.WriteAllText(Path.Combine(basis, "geheim.txt"), "x");
        List<Regel> mappen = [new("Films", films)];

        Assert.That(LokaalOverzicht.Vind(mappen, "Films", "a.mkv"), Is.Not.Null);
        Assert.That(LokaalOverzicht.Vind(mappen, "Films", "../geheim.txt"), Is.Null);
        Assert.That(LokaalOverzicht.Vind(mappen, "Films", Path.Combine(basis, "geheim.txt")), Is.Null);
        Assert.That(LokaalOverzicht.Vind(mappen, "Series", "a.mkv"), Is.Null);
        Assert.That(LokaalOverzicht.Vind(null, "Films", "a.mkv"), Is.Null);
        Directory.Delete(basis, true);
    }
}
