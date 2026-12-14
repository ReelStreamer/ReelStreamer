using NUnit.Framework;

namespace ReelStreamer.Tests;

/// <summary>De community-scripts-bestanden mogen niet uit de pas lopen met het ene LXC-script.</summary>
public sealed class CommunityScriptsTests
{
    private static string Lees(params string[] pad)
    {
        var map = new DirectoryInfo(TestContext.CurrentContext.TestDirectory);
        while (map is not null && !File.Exists(Path.Combine(map.FullName, "ReelStreamer.slnx"))) map = map.Parent;
        Assert.That(map, Is.Not.Null, "Projectmap niet gevonden.");
        return File.ReadAllText(Path.Combine([map!.FullName, .. pad])).Replace("\r\n", "\n");
    }

    [Test]
    public void InstallatiedeelIsGelijkAanDatVanHetLxcScript()
    {
        var blok = Lees("deploy", "lxc", "ReelStreamer-lxc.sh")
            .Split("<<'EOF_INSTALL'\n")[1].Split("\nEOF_INSTALL\n")[0];

        Assert.That(Lees("install", "reelstreamer-install.sh"), Does.EndWith(blok + "\n"),
            "Neem het EOF_INSTALL-blok uit ReelStreamer-lxc.sh opnieuw over in install/reelstreamer-install.sh.");
    }

    [TestCase("var_cpu=", "2")]
    [TestCase("var_ram=", "2048")]
    [TestCase("var_disk=", "16")]
    [TestCase("var_version=", "13")]
    public void ContainerIsGelijkAanDieVanHetLxcScript(string naam, string waarde)
    {
        Assert.That(Lees("deploy", "lxc", "ReelStreamer-lxc.sh"), Does.Contain($"{naam}\"{waarde}\""));
        Assert.That(Lees("ct", "reelstreamer.sh"), Does.Contain($"{naam}\"${{{naam.TrimEnd('=')}:-{waarde}}}\""));
    }
}
