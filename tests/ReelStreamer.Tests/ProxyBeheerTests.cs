using System.Net;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class ProxyBeheerTests
{
    private string map = "";
    [SetUp] public void Maak() => map = Directory.CreateTempSubdirectory("nzbs-proxy").FullName;
    [TearDown] public void Ruim() => Directory.Delete(map, true);

    private ProxyBeheer Beheer() => new(map, null, NullLoggerFactory.Instance, new DevLogin("192.168.1.47").Bevat);

    private static async Task<string> Bezoeker(RequestDelegate keten, string doorgestuurd = "203.0.113.5")
    {
        var ctx = new DefaultHttpContext();
        ctx.Connection.RemoteIpAddress = IPAddress.Parse("192.168.20.1");
        ctx.Request.Headers["X-Forwarded-For"] = doorgestuurd;
        await keten(ctx);
        return ctx.Connection.RemoteIpAddress!.ToString();
    }

    [Test]
    public async Task Herkende_proxy_toevoegen_werkt_meteen_en_blijft_bewaard()
    {
        var beheer = Beheer();
        beheer.Bewaar([], eigenNetwerk: false);
        var keten = beheer.Koppel(_ => Task.CompletedTask);
        Assert.That(await Bezoeker(keten), Is.EqualTo("192.168.20.1"));
        Assert.That(beheer.Herkend, Is.EqualTo(new[] { "192.168.20.1" }));

        beheer.Bewaar(["192.168.20.1"]);

        Assert.That(await Bezoeker(keten), Is.EqualTo("203.0.113.5"));
        Assert.That(beheer.Herkend, Is.Empty);
        Assert.That(Beheer().Eigen, Is.EqualTo(new[] { "192.168.20.1" }));
    }

    [Test]
    public async Task Eigen_netwerk_is_standaard_vertrouwd_en_kan_uit()
    {
        var beheer = Beheer();
        var keten = beheer.Koppel(_ => Task.CompletedTask);
        Assert.That(await Bezoeker(keten), Is.EqualTo("203.0.113.5"));

        beheer.Bewaar([], eigenNetwerk: false);

        Assert.That(await Bezoeker(keten), Is.EqualTo("192.168.20.1"));
        Assert.That(Beheer().EigenNetwerk, Is.False);
    }

    [Test]
    public async Task Doorgestuurd_loopback_adres_geldt_niet_als_de_server_zelf()
    {
        var keten = Beheer().Koppel(_ => Task.CompletedTask);
        Assert.That(await Bezoeker(keten, "127.0.0.1"), Is.EqualTo("192.168.20.1"));
        Assert.That(await Bezoeker(keten, "192.168.1.47"), Is.EqualTo("192.168.20.1"), "DevLogin-adres mag niet worden overgenomen");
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
