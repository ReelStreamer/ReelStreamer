using System.Net;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class VertrouwdeProxiesTests
{
    private static async Task<HttpContext> Verwerk(string instelling, string verbinding, string doorgestuurd)
    {
        var ctx = new DefaultHttpContext();
        ctx.Request.Scheme = "http";
        ctx.Connection.RemoteIpAddress = IPAddress.Parse(verbinding);
        ctx.Request.Headers["X-Forwarded-For"] = doorgestuurd;
        ctx.Request.Headers["X-Forwarded-Proto"] = string.Join(',', doorgestuurd.Split(',').Select(_ => "https"));
        var opties = VertrouwdeProxies.Opties(instelling);
        await new ForwardedHeadersMiddleware(_ => Task.CompletedTask, NullLoggerFactory.Instance, Options.Create(opties)).Invoke(ctx);
        return ctx;
    }

    [TestCase(null)]
    [TestCase("")]
    [TestCase("onzin")]
    public void Zonder_instelling_is_alleen_de_eigen_computer_vertrouwd(string? instelling)
    {
        var opties = VertrouwdeProxies.Opties(instelling);
        Assert.That(VertrouwdeProxies.Vertrouwd(opties, IPAddress.Parse("::ffff:127.0.0.1")), Is.True);
        Assert.That(VertrouwdeProxies.Vertrouwd(opties, IPAddress.Parse("192.168.1.47")), Is.False);
    }

    [Test]
    public async Task Proxy_op_dezelfde_computer_werkt_zonder_instelling()
    {
        var ctx = await Verwerk("", "127.0.0.1", "203.0.113.5");
        Assert.That(ctx.Connection.RemoteIpAddress, Is.EqualTo(IPAddress.Parse("203.0.113.5")));
    }

    [Test]
    public async Task Vertrouwde_proxy_geeft_bezoekersadres_en_https()
    {
        var ctx = await Verwerk("192.168.1.47", "192.168.1.47", "203.0.113.5");
        Assert.That(ctx.Connection.RemoteIpAddress, Is.EqualTo(IPAddress.Parse("203.0.113.5")));
        Assert.That(ctx.Request.IsHttps, Is.True);
    }

    [Test]
    public async Task Ander_adres_mag_niets_doorgeven()
    {
        var ctx = await Verwerk("192.168.1.47", "198.51.100.9", "127.0.0.1");
        Assert.That(ctx.Connection.RemoteIpAddress, Is.EqualTo(IPAddress.Parse("198.51.100.9")));
        Assert.That(ctx.Request.IsHttps, Is.False);
    }

    [Test]
    public async Task Zelf_meegestuurd_adres_voor_de_echte_bezoeker_telt_niet()
    {
        var ctx = await Verwerk("192.168.1.0/24", "192.168.1.47", "127.0.0.1, 203.0.113.5");
        Assert.That(ctx.Connection.RemoteIpAddress, Is.EqualTo(IPAddress.Parse("203.0.113.5")));
    }
}
