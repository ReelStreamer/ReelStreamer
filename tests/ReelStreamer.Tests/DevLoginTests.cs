using System.Net;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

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
    public void InterneOmzettingHoudtHetAdresVanDeKijker()
    {
        var ctx = new Microsoft.AspNetCore.Http.DefaultHttpContext();
        ctx.Connection.RemoteIpAddress = IPAddress.Loopback;
        ctx.Request.Headers["X-Forwarded-For"] = "192.168.1.47";
        var koppen = StreamAuthenticatie.MaakKoppen(ctx.Request, null);
        Assert.That(new DevLogin("192.168.1.47").Toegestaan(IPAddress.Loopback, koppen["X-Forwarded-For"], "127.0.0.1"), Is.True);
    }

    [Test]
    public void StaatStandaardUit()
    {
        Assert.That(new DevLogin(null).Aan, Is.False);
        Assert.That(new DevLogin("true").Aan, Is.False);
    }
}
