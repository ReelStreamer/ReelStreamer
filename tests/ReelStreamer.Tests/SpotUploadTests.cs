extern alias spot;
using System.Net;
using System.Net.Sockets;
using System.Text;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Yenc;
using spot::ReelStreamer.Plugins.SpotToevoegen;

namespace ReelStreamer.Tests;

public sealed class SpotUploadTests
{
    [Test]
    public void BestandDelenZijnTerugTeLezenEnStaanInDeNzb()
    {
        var map = Directory.CreateTempSubdirectory("spotupload");
        try
        {
            var data = new byte[2500];
            new Random(1).NextBytes(data);
            File.WriteAllBytes(Path.Combine(map.FullName, "film.mkv"), data);
            var maker = new BestandArtikelen("Tester", deelGrootte: 1000);
            var terug = new List<byte>();
            foreach (var artikel in maker.Maak(map.GetFiles()))
            {
                var ruw = artikel.Regels.SelectMany(r => r.Concat("\r\n"u8.ToArray())).ToArray();
                var doel = new byte[ruw.Length];
                YencDecoder.Decodeer(ruw, doel, out var n);
                terug.AddRange(doel.Take(n));
            }
            Assert.That(terug, Is.EqualTo(data));
            Assert.That(SpotInvoer.NzbGrootte(maker.Nzb), Is.EqualTo(2500));
        }
        finally { map.Delete(true); }
    }

    [Test]
    public async Task PlaatsenVolgtHetNntpProtocol()
    {
        var luister = new TcpListener(IPAddress.Loopback, 0);
        luister.Start();
        var ontvangen = new List<string>();
        var server = Task.Run(async () =>
        {
            using var klant = await luister.AcceptTcpClientAsync();
            using var s = klant.GetStream();
            using var lezer = new StreamReader(s, Encoding.Latin1);
            async Task Zeg(string t) => await s.WriteAsync(Encoding.ASCII.GetBytes(t + "\r\n"));
            await Zeg("200 ok");
            while (await lezer.ReadLineAsync() is { } regel)
            {
                if (regel.StartsWith("STAT")) await Zeg("430 nee");
                else if (regel == "POST")
                {
                    await Zeg("340 ga");
                    while (await lezer.ReadLineAsync() is { } r && r != ".") ontvangen.Add(r);
                    await Zeg("240 geplaatst");
                }
            }
        });
        using (var tcp = new TcpClient())
        {
            await tcp.ConnectAsync(IPAddress.Loopback, ((IPEndPoint)luister.LocalEndpoint).Port);
            var artikel = new Artikel("g", "a@spot.net", "onderwerp", ["From: x <y@z>"], [".punt"u8.ToArray()]);
            await NntpPlaatser.PlaatsAsync(tcp.GetStream(), new("x", 1, "", ""), [artikel], new Snelheidslimiet(), null, CancellationToken.None);
        }
        await server;
        luister.Stop();
        Assert.That(ontvangen, Does.Contain("Message-ID: <a@spot.net>").And.Contain("..punt"));
    }

    [Test]
    public void HerstelPercentageEnVeiligeNamen()
    {
        Assert.That(Par2Maker.Argumenten([new FileInfo("film.mkv")], 15), Is.EqualTo(new[] { "create", "-q", "-r15", "--", "film.par2", "film.mkv" }));
        Assert.That(Ontvangst.VeiligeNaam(@"..\..\etc/-x;rm.mkv"), Is.EqualTo("x_rm.mkv"));
    }
}

public sealed class SpotInpakkenTests
{
    [Test]
    public void DelenZonderCompressieEnAlIngepaktWordtOvergeslagen()
    {
        Assert.That(Inpakker.Argumenten(true, 50, "film", [new FileInfo("film.mkv")]).Take(8),
            Is.EqualTo(new[] { "a", "-m0", "-ep1", "-y", "-idq", "-v50m", "--", "film.rar" }));
        Assert.That(Inpakker.DeelMb(1L << 30), Is.EqualTo(50));
        Assert.That(Inpakker.DeelMb(30L << 30), Is.EqualTo(250));
        Assert.That(Inpakker.AlIngepakt([new FileInfo("a.part01.rar")]), Is.True);
        Assert.That(Inpakker.AlIngepakt([new FileInfo("a.mkv")]), Is.False);
    }
}
