extern alias media;
using media::ReelStreamer.Plugins.LokaleMedia;

namespace ReelStreamer.Tests;

public sealed class BladerenTests
{
    [Test]
    public void GeeftAlleenMappenEnDeMapErboven()
    {
        var map = Directory.CreateTempSubdirectory("bladeren-").FullName;
        try
        {
            Directory.CreateDirectory(Path.Combine(map, "films"));
            File.WriteAllText(Path.Combine(map, "geheim.txt"), "x");
            var lijst = Bladeren.Lees(map);

            Assert.That(lijst.Mappen, Is.EqualTo(new[] { Path.Combine(map, "films") }));
            Assert.That(lijst.Ouder, Is.EqualTo(Path.GetDirectoryName(map)));
            Assert.That(Bladeren.Lees("relatief").Fout, Is.Not.Null);
        }
        finally { Directory.Delete(map, true); }
    }
}
