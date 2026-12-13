using System.Net;
using NZBstreamer.Server;

namespace NZBstreamer.Tests;

public sealed class DevLoginTests
{
    [TestCase("192.168.1.47", null, "192.168.20.130", true)]
    [TestCase("::ffff:192.168.1.47", null, "192.168.20.130", true)]
    [TestCase("127.0.0.1", "192.168.1.47", "192.168.20.130", true)]
    [TestCase("192.168.1.50", null, "192.168.20.130", false)]
    [TestCase("127.0.0.1", "192.168.1.47, 192.168.1.50", "192.168.20.130", false)]
    [TestCase("192.168.1.50", "192.168.1.47", "192.168.20.130", false)]
    [TestCase("192.168.1.47", null, "kwaad.example", false)]
    public void AlleenOpgegevenAdressen(string verbinding, string? doorgestuurd, string host, bool verwacht) =>
        Assert.That(new DevLogin("192.168.1.47").Toegestaan(IPAddress.Parse(verbinding), doorgestuurd, host), Is.EqualTo(verwacht));

    [Test]
    public void StaatStandaardUit()
    {
        Assert.That(new DevLogin(null).Aan, Is.False);
        Assert.That(new DevLogin("true").Aan, Is.False);
    }
}
