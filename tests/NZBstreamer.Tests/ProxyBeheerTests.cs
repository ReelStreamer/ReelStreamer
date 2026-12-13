using System.Net;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using NZBstreamer.Server;

namespace NZBstreamer.Tests;

public class ProxyBeheerTests
{
    private string map = "";
    [SetUp] public void Maak() => map = Directory.CreateTempSubdirectory("nzbs-proxy").FullName;
    [TearDown] public void Ruim() => Directory.Delete(map, true);

    private ProxyBeheer Beheer() => new(map, null, NullLoggerFactory.Instance);

    private static async Task<string> Bezoeker(RequestDelegate keten)
    {
        var ctx = new DefaultHttpContext();
        ctx.Connection.RemoteIpAddress = IPAddress.Parse("192.168.20.1");
        ctx.Request.Headers["X-Forwarded-For"] = "203.0.113.5";
        await keten(ctx);
        return ctx.Connection.RemoteIpAddress!.ToString();
    }

    [Test]
    public async Task Herkende_proxy_toevoegen_werkt_meteen_en_blijft_bewaard()
    {
        var beheer = Beheer();
        var keten = beheer.Koppel(_ => Task.CompletedTask);
        Assert.That(await Bezoeker(keten), Is.EqualTo("192.168.20.1"));
        Assert.That(beheer.Herkend, Is.EqualTo(new[] { "192.168.20.1" }));

        beheer.Bewaar(["192.168.20.1"]);

        Assert.That(await Bezoeker(keten), Is.EqualTo("203.0.113.5"));
        Assert.That(beheer.Herkend, Is.Empty);
        Assert.That(Beheer().Eigen, Is.EqualTo(new[] { "192.168.20.1" }));
    }

    [TestCase("192.168.1.1", true)]
    [TestCase("10.0.0.0/8", true)]
    [TestCase("2400:cb00::/32", true)]
    [TestCase("0.0.0.0/0", false)]
    [TestCase("::/0", false)]
    [TestCase("proxy.local", false)]
    public void Alleen_adressen_en_niet_te_ruime_reeksen(string deel, bool geldig)
        => Assert.That(VertrouwdeProxies.Geldig(deel), Is.EqualTo(geldig));
}
