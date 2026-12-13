namespace NZBstreamer.Tests;

/// <summary>Vangnet voor de grens van 200 regels: wat nu nog te groot is mag niet groeien, nieuwe bestanden blijven eronder.</summary>
public class BestandsGrootteTests
{
    private const int Grens = 200;

    // De werkvoorraad van de refactor. Na het splitsen: regel weghalen.
    private static readonly Dictionary<string, int> NogTeGroot = new()
    {
        ["src/NZBstreamer.Core/Downloaden/DownloadBeheer.cs"] = 384,
        ["src/NZBstreamer.Core/Metadata/Tmdb.cs"] = 205,
        ["src/NZBstreamer.Core/Nntp/NntpVerbinding.cs"] = 250,
        ["src/NZBstreamer.Core/Nzb/NzbParser.cs"] = 214,
        ["src/NZBstreamer.Core/Plugins/PluginBeheer.cs"] = 353,
        ["src/NZBstreamer.Core/Rar/RarArchief.cs"] = 217,
        ["src/NZBstreamer.Core/Rar/RarHeaders.cs"] = 341,
        ["src/NZBstreamer.Core/Rar/RarStream.cs"] = 243,
        ["src/NZBstreamer.Core/Spotnet/SpotIndex.cs"] = 740,
        ["src/NZBstreamer.Desktop/Program.cs"] = 744,
        ["src/NZBstreamer.Server/GebruikersOpslag.cs"] = 784,
        ["src/NZBstreamer.Server/InstallatieWizard.cs"] = 239,
        ["src/NZBstreamer.Server/LokaleMeilisearchWorker.cs"] = 236,
        ["src/NZBstreamer.Server/MeilisearchZoeker.cs"] = 375,
        ["src/NZBstreamer.Setup.Actions/InstallatieActies.cs"] = 237,
        ["src/Plugins/Ondertitels/Bronnen.cs"] = 295,
        ["src/Plugins/Ondertitels/OpenSubtitles.cs"] = 204,
        ["src/Plugins/PlexStreamer/PlexMount.cs"] = 245,
        ["src/Plugins/PlexStreamer/PlexVirtueleMap.cs"] = 207,
        ["src/Plugins/Wensenlijst/Program.cs"] = 236,
        ["web/src/api/client.ts"] = 278,
        ["web/src/layouts/components/SettingsDrawer.tsx"] = 232,
        ["web/src/views/detail/index.tsx"] = 370,
        ["web/src/views/oud/plugins/Plugins.tsx"] = 353,
        ["web/src/views/setup/InstallatieWizard.tsx"] = 390,
        ["web/src/views/speler/components/Speler.tsx"] = 430,
        ["web/src/views/spots/index.tsx"] = 250,
    };

    [Test]
    public void GeenBestandBovenDeGrens()
    {
        var map = TestContext.CurrentContext.TestDirectory;
        while (!File.Exists(Path.Combine(map, "build.ps1"))) map = Path.GetDirectoryName(map)!;
        var te = new[] { ("src", "*.cs"), ("web/src", "*.ts"), ("web/src", "*.tsx") }
            .SelectMany(zoek => Directory.EnumerateFiles(Path.Combine(map, zoek.Item1), zoek.Item2, SearchOption.AllDirectories))
            .Select(pad => (Naam: Path.GetRelativePath(map, pad).Replace('\\', '/'), Pad: pad))
            .Where(b => !b.Naam.Contains("/obj/") && !b.Naam.Contains("/bin/") && !b.Naam.Contains(".test."))
            .Select(b => (b.Naam, Regels: File.ReadLines(b.Pad).Count()))
            .Where(b => b.Regels > NogTeGroot.GetValueOrDefault(b.Naam, Grens))
            .Select(b => $"{b.Naam}: {b.Regels}");

        Assert.That(te, Is.Empty, "Splits dit bestand (grens 200 regels, of niet verder laten groeien).");
    }
}
