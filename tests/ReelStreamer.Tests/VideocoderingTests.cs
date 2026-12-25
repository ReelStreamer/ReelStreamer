using ReelStreamer.Core.Streamen;
using Microsoft.AspNetCore.Http;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class VideocoderingTests
{
    [Test]
    public void InterneOmzettingNeemtDeBrowserSessieMee()
    {
        var request = new DefaultHttpContext().Request;
        request.Headers.Cookie = $"{GebruikersOpslag.SessieCookie}=test-sessie";

        var koppen = StreamAuthenticatie.MaakKoppen(request, "rar-wachtwoord");

        Assert.Multiple(() =>
        {
            Assert.That(koppen["Cookie"], Is.EqualTo($"{GebruikersOpslag.SessieCookie}=test-sessie"));
            Assert.That(koppen["X-Wachtwoord"], Is.EqualTo("rar-wachtwoord"));
        });
    }

    [Test]
    public void InterneOmzettingNeemtEenVideosleutelAlsBearerMee()
    {
        var request = new DefaultHttpContext().Request;
        request.QueryString = new QueryString("?sleutel=test-videosleutel");

        var koppen = StreamAuthenticatie.MaakKoppen(request, null);

        Assert.That(koppen["Authorization"], Is.EqualTo("Bearer test-videosleutel"));
    }

    [TestCase("h264,yuv420p", true)]
    [TestCase("h264,yuv420p10le", false)]
    [TestCase("hevc,yuv420p10le", false)]
    [TestCase("hevc,yuv420p10le,smpte2084", false)]
    [TestCase("av1,yuv420p,arib-std-b67", false)]
    [TestCase("av1,yuv420p", true)]
    [TestCase("", true)]
    public void AlleenOmzettenWatDeBrowserNietKan(string probe, bool kan) => Assert.That(Videocodering.BrowserKan(probe), Is.EqualTo(kan));

    [Test]
    public void AlleAudiosporenMeeZonderGedwongenDownmix()
    {
        var a = Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>());
        Assert.That(a, Does.Contain("0:a?"));                 // alle sporen (talen), niet alleen 0:a:0
        Assert.That(a, Does.Not.Contain("0:a:0?"));
        Assert.That(a, Does.Not.Contain("-ac"));               // geen downmix: 5.1 blijft 5.1
    }

    [Test]
    public void AudioWordtGekopieerdAlsDieAlAacIs()
    {
        var metCopy = Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>(), audioKopieren: true);
        var zonderCopy = Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>(), audioKopieren: false);
        Assert.That(metCopy[metCopy.IndexOf("-c:a") + 1], Is.EqualTo("copy"));
        Assert.That(zonderCopy[zonderCopy.IndexOf("-c:a") + 1], Is.EqualTo("aac"));
    }

    [Test]
    public void GpuEncoderVervangtKopieren()
    {
        var encoder = Videocodering.Kandidaten(false, ["/dev/dri/renderD128"]).Last();
        var a = Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>(), encoder);
        Assert.That(a, Does.Contain("h264_vaapi"));
        Assert.That(a, Does.Not.Contain("copy"));
        Assert.That(a.IndexOf("-vaapi_device"), Is.LessThan(a.IndexOf("-i")));
        Assert.That(Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>()), Does.Contain("copy"));
    }

    [Test]
    public void HdrBronWordtNaarSdrGetonemaptVoorGpuEncoder()
    {
        var bron = Videocodering.LeesBron("hevc,yuv420p10le,smpte2084");
        var vaapi = Videocodering.Kandidaten(false, ["/dev/dri/renderD128"]).Last();
        var a = Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>(), vaapi, bron.IsHdr);
        var filters = a[a.IndexOf("-vf") + 1];

        Assert.That(bron.IsHdr, Is.True);
        Assert.That(filters, Does.Contain("tonemap=tonemap=hable"));
        Assert.That(filters, Does.Contain("format=nv12,hwupload"));
        Assert.That(a, Does.Contain("h264_vaapi"));
    }

    [Test]
    public void SdrGpuBronKrijgtGeenTonemap()
    {
        var vaapi = Videocodering.Kandidaten(false, ["/dev/dri/renderD128"]).Last();
        var a = Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>(), vaapi);
        Assert.That(a[a.IndexOf("-vf") + 1], Is.EqualTo("format=nv12,hwupload"));
    }

    [Test]
    public void LogregelNoemtBronEnEncoderOfGeenGpu()
    {
        var bron = Videocodering.LeesBron("hevc,yuv420p10le,smpte2084");
        var encoder = Videocodering.Kandidaten(false, ["/dev/dri/renderD128"]).Last();
        Assert.That(Videocodering.Logregel(bron, encoder), Does.Contain("broncodec hevc").And.Contain("encoder h264_vaapi"));
        Assert.That(Videocodering.Logregel(bron, null), Does.Contain("encoder geen GPU"));
    }

    [Test]
    public void BitrateArgumentenZijnVbrMetPiekBovenHetGemiddelde()
    {
        var a = Videocodering.BitrateArgumenten(2500);
        Assert.That(a, Is.EqualTo(new[] { "-b:v", "2500k", "-maxrate", "3750k", "-bufsize", "5000k" }));
    }

    [Test]
    public void BitrateLimietWordtAlleenBijEenEncoderToegevoegd()
    {
        var encoder = Videocodering.Kandidaten(false, ["/dev/dri/renderD128"]).Last();
        var metEncoder = Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>(), encoder, maxBitrateKbps: 2500);
        var zonderEncoder = Omzetter.Argumenten("http://x", 0, new Dictionary<string, string>(), maxBitrateKbps: 2500);

        Assert.That(metEncoder, Does.Contain("-maxrate"));
        Assert.That(zonderEncoder, Does.Not.Contain("-maxrate"));         // kopiëren kan geen bitrate begrenzen
    }

    [Test]
    public void BitrateInstellingRekentMBpsOmNaarKbps()
    {
        var instelling = new ReelStreamer.Core.Instellingen.TranscodeInstellingen(MaxBitrateMBps: 10);
        Assert.That(instelling.MaxBitrateKbps, Is.EqualTo(81920));        // 10 MB/s * 8 * 1024
    }

    [TestCase(10000, 9000, false)]     // ruim onder de limiet: niet omzetten voor bitrate
    [TestCase(10000, 10999, false)]    // 10% marge: net erboven mag nog kopiëren
    [TestCase(10000, 11001, true)]     // echt boven de limiet (+10%): omzetten
    [TestCase(0, 999999, false)]       // geen limiet ingesteld
    public void AlleenBovenDeLimietMetMargeWordtOmgezetVoorBitrate(int maxBitrateKbps, long bronBitrateKbps, bool bovenLimiet)
    {
        var bron = new VideoBron("h264", "yuv420p", "onbekend", bronBitrateKbps);
        Assert.That(bron.BovenLimiet(maxBitrateKbps), Is.EqualTo(bovenLimiet));
    }

    [Test]
    public void OnbekendeBronbitrateWordtNietGeforceerdOmgezet()
    {
        var bron = new VideoBron("h264", "yuv420p", "onbekend", BitrateKbps: null);
        Assert.That(bron.BovenLimiet(5000), Is.False);
    }
}
