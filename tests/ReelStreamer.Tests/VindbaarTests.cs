using System.Net;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class VindbaarTests
{
    [TestCase("192.168.20.141", true)]
    [TestCase("10.1.2.3", true)]
    [TestCase("::ffff:172.16.0.9", true)]
    [TestCase("127.0.0.1", true)]
    [TestCase("8.8.8.8", false)]
    public void AlleenHetEigenNetwerkKrijgtAntwoord(string adres, bool mag) =>
        Assert.That(Vindbaar.MagAntwoord(IPAddress.Parse(adres)), Is.EqualTo(mag));

    [TestCase("http://0.0.0.0:8100", 8100)]
    [TestCase("http://*:9000", 9000)]
    [TestCase("http://[::]:8100", 8100)]
    [TestCase("http://127.0.0.1:8100", null)]
    [TestCase("http://localhost:8100", null)]
    public void AlleenEenBereikbarePoortWordtGenoemd(string adres, int? poort) =>
        Assert.That(Vindbaar.PoortVoorAnderen([adres]), Is.EqualTo(poort));

    [Test]
    public void HetAntwoordIsGeldigeJson() => Assert.That(
        System.Text.Json.JsonDocument.Parse(Vindbaar.Antwoord("mijn\"pc", "1.2.3", 8100)).RootElement.GetProperty("naam").GetString(),
        Is.EqualTo("mijnpc"));
}
