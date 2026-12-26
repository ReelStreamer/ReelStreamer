using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public sealed class ServerUpdateBeheerTests
{
    [Test]
    public void LeesRelease_HerkentVReleaseMetLinuxAssets()
    {
        using var json = System.Text.Json.JsonDocument.Parse("""
            {
              "tag_name": "v2026.12.16.1",
              "html_url": "https://github.com/ReelStreamer/ReelStreamer/releases/tag/v2026.12.16.1",
              "assets": [{
                "name": "reelstreamer-v2026.12.16.1-linux-x64.tar.gz",
                "url": "https://api.github.com/assets/1",
                "digest": "sha256:0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef",
                "size": 1
              }]
            }
            """);

        var release = ServerUpdateBeheer.LeesRelease(json.RootElement);

        Assert.That(release, Is.Not.Null);
        Assert.That(release!.Versie.ToString(), Is.EqualTo("2026.12.16.1"));
        Assert.That(release.Assets[0].Naam, Is.EqualTo("reelstreamer-v2026.12.16.1-linux-x64.tar.gz"));
    }

    [TestCase("pc-v2026.12.15.24", "2026.12.15.24")]
    [TestCase("v2026.12.16.1", "2026.12.16.1")]
    public void VersieUitTag_HerkentBeideReleasevormen(string tag, string verwacht)
    {
        Assert.That(ServerUpdateBeheer.VersieUitTag(tag)?.ToString(), Is.EqualTo(verwacht));
    }

    [TestCase("pc-v2026.12.15.24", "2026.12.15.24", "linux-x64", "reelstreamer-2026.12.15.24-linux-x64.tar.gz")]
    [TestCase("v2026.12.16.1", "2026.12.16.1", "linux-x64", "reelstreamer-v2026.12.16.1-linux-x64.tar.gz")]
    public void LinuxAssetNaam_VolgtDeTagvorm(string tag, string versieTekst, string architectuur, string verwacht)
    {
        Assert.That(ServerUpdateBeheer.LinuxAssetNaam(tag, Version.Parse(versieTekst), architectuur), Is.EqualTo(verwacht));
    }

    [Test]
    public void Nieuwste_SlaatEenReleaseZonderPakketVoorDitSysteemOver()
    {
        static ServerUpdateBeheer.Release Maak(string v, params string[] namen) =>
            new("pc-v" + v, Version.Parse(v), "", [.. namen.Select(n => new ServerUpdateBeheer.ReleaseBestand(n, "", "", 1))]);
        ServerUpdateBeheer.Release[] releases = [Maak("2026.12.26.5", "a.msi", "a.tar.gz"), Maak("2026.12.26.6", "b.msi", "b.tar.gz"), Maak("2026.12.26.7", "c.tar.gz")];
        string? Kies(string huidig, string soort) => ServerUpdateBeheer.Nieuwste(releases, Version.Parse(huidig),
            (v, _) => $"{(char)('a' + v.Revision - 5)}.{soort}")?.Bestand.Naam;

        Assert.That(Kies("2026.12.26.5", "tar.gz"), Is.EqualTo("c.tar.gz"));
        Assert.That(Kies("2026.12.26.5", "msi"), Is.EqualTo("b.msi"));
        Assert.That(Kies("2026.12.26.6", "msi"), Is.Null, "geen fout: er is voor dit systeem niets nieuwers");
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("release-2026.12.16.1")]
    [TestCase("v2026.bad.16.1")]
    public void VersieUitTag_WeigertOnbekendeOfOngeldigeTags(string? tag)
    {
        Assert.That(ServerUpdateBeheer.VersieUitTag(tag), Is.Null);
    }
}
