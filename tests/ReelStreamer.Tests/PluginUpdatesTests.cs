using System.IO.Compression;
using System.Security.Cryptography;
using ReelStreamer.Core.Plugins;

namespace ReelStreamer.Tests;

public class PluginUpdatesTests
{
    private string map = "";

    [SetUp] public void Begin() => map = Directory.CreateTempSubdirectory("plugin-updates").FullName;
    [TearDown] public void Einde() => Directory.Delete(map, true);

    [TestCase("1.0.0", "1.1.0")]
    [TestCase("1.0.0", "2026.12.15.13")]
    [TestCase("2026.12.15.13", "2026.12.15.14")]
    public async Task Nieuwere_meegeleverde_versie_wordt_automatisch_geinstalleerd(string oud, string nieuw)
    {
        var data = Path.Combine(map, "data");
        var pakketten = Path.Combine(map, "pakketten");
        Directory.CreateDirectory(Path.Combine(data, "plugins", "proef"));
        Directory.CreateDirectory(pakketten);
        File.WriteAllText(Path.Combine(data, "plugins", "proef", "plugin.json"), Manifest(oud));
        var zipPad = Path.Combine(pakketten, "proef.zip");
        using (var zip = ZipFile.Open(zipPad, ZipArchiveMode.Create))
        {
            using (var w = new StreamWriter(zip.CreateEntry("plugin.json").Open())) w.Write(Manifest(nieuw));
            using (var w = new StreamWriter(zip.CreateEntry("proef").Open())) w.Write("programma");
        }
        var hash = Convert.ToHexStringLower(SHA256.HashData(File.ReadAllBytes(zipPad)));
        File.WriteAllText(Path.Combine(pakketten, "plugins-catalogus.json"),
            $$"""{"plugins":[{"id":"proef","versie":"{{nieuw}}","bestand":"proef.zip","sha256":"{{hash}}"}]}""");
        await using var beheer = new PluginBeheer(data, () => "http://127.0.0.1:5000");
        var updates = new PluginUpdates(data, pakketten, beheer);

        Assert.That(updates.Lijst(), Is.EqualTo(new[] { new PluginUpdate("proef", nieuw, true, false) }));
        Assert.That(updates.Beschikbaar(), Is.Empty, "al geïnstalleerd");
        updates.ZetAutomatisch("proef", true);
        await updates.WerkAutomatischBijAsync((melding, e) => Assert.Fail(melding + e.Message));

        Assert.That(updates.Lijst(), Is.EqualTo(new[] { new PluginUpdate("proef", nieuw, false, true) }));
    }

    private static string Manifest(string versie) => $$"""{"id":"proef","naam":"Proef","versie":"{{versie}}","programma":"proef"}""";
}
