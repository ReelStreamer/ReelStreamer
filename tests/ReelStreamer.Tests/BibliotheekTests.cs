using ReelStreamer.Core.Bibliotheek;

namespace ReelStreamer.Tests;

public class BibliotheekTests
{
    [TestCase("Spider-Man.No.Way.Home.2021.2160p.WEB-DL.x265", null, null, "Films/Spider-Man No Way Home (2021)/Spider-Man No Way Home (2021).strm")]
    [TestCase("Spider-Man.No.Way.Home.2021.2160p", "Spider-Man: No Way Home", 2021, "Films/Spider-Man No Way Home (2021)/Spider-Man No Way Home (2021).strm")]
    [TestCase("Top.Gear.S01E02.720p", null, null, "Series/Top Gear/Season 01/Top Gear S01E02.strm")]
    [TestCase("Top Gear S03 COMPLETE", null, null, "Series/Top Gear/Season 03/Top Gear S03.strm")]
    [TestCase("Iets zonder jaar 1080p", null, null, "Films/Iets zonder jaar/Iets zonder jaar.strm")]
    public void RelatiefPad(string release, string? titel, int? jaar, string verwacht)
        => Assert.That(StrmBibliotheek.RelatiefPad(release, titel, jaar), Is.EqualTo(verwacht));

    [TestCase("a/b\\c:d*e?f\"g<h>i|j", "a b c d e f g h i j")]
    [TestCase("..", "Onbekend")]
    [TestCase("eind. . ", "eind")]
    [TestCase("", "Onbekend")]
    public void Veilig(string invoer, string verwacht) => Assert.That(StrmBibliotheek.Veilig(invoer), Is.EqualTo(verwacht));
}
