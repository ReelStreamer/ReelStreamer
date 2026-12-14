namespace ReelStreamer.Tests;

/// <summary>Vangnet voor de grens van 200 regels: wat nu nog te groot is mag niet groeien, nieuwe bestanden blijven eronder.</summary>
public class BestandsGrootteTests
{
    private const int Grens = 200;

    // De werkvoorraad van de refactor. Na het splitsen: regel weghalen.
    private static readonly Dictionary<string, int> NogTeGroot = new()
    {
        ["src/ReelStreamer.Core/Downloaden/DownloadBeheer.cs"] = 384,
        ["src/ReelStreamer.Core/Metadata/Tmdb.cs"] = 205,
        ["src/ReelStreamer.Core/Nntp/NntpVerbinding.cs"] = 250,
        ["src/ReelStreamer.Core/Nzb/NzbParser.cs"] = 214,
        ["src/ReelStreamer.Core/Plugins/PluginBeheer.cs"] = 353,
        ["src/ReelStreamer.Core/Rar/RarArchief.cs"] = 217,
        ["src/ReelStreamer.Core/Rar/RarHeaders.cs"] = 341,
        ["src/ReelStreamer.Core/Rar/RarStream.cs"] = 243,
        ["src/ReelStreamer.Core/Spotnet/SpotIndex.cs"] = 740,
        ["src/ReelStreamer.Desktop/Program.cs"] = 744,
        ["src/ReelStreamer.Server/GebruikersOpslag.cs"] = 784,
        ["src/ReelStreamer.Server/InstallatieWizard.cs"] = 239,
        ["src/ReelStreamer.Server/LokaleMeilisearchWorker.cs"] = 236,
        ["src/ReelStreamer.Server/MeilisearchZoeker.cs"] = 375,
        ["src/ReelStreamer.Setup.Actions/InstallatieActies.cs"] = 237,
        ["src/Plugins/Ondertitels/Bronnen.cs"] = 295,
        ["src/Plugins/Ondertitels/OpenSubtitles.cs"] = 204,
        ["src/Plugins/PlexStreamer/PlexMount.cs"] = 245,
        ["src/Plugins/PlexStreamer/PlexVirtueleMap.cs"] = 207,
        ["src/Plugins/Wensenlijst/Program.cs"] = 236,
        ["web/src/api/client.ts"] = 278,
        ["web/src/layouts/components/SettingsDrawer.tsx"] = 232,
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
