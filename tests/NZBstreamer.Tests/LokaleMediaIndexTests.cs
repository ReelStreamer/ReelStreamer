extern alias media;
using media::NZBstreamer.Plugins.LokaleMedia;

namespace NZBstreamer.Tests;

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
