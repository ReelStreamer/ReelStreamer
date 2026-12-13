using NZBstreamer.Core.Streamen;

namespace NZBstreamer.Tests;

public class VideocoderingTests
{
    [TestCase("h264,yuv420p", true)]
    [TestCase("h264,yuv420p10le", false)]
    [TestCase("hevc,yuv420p10le", false)]
    [TestCase("av1,yuv420p", true)]
    [TestCase("", true)]
    public void AlleenOmzettenWatDeBrowserNietKan(string probe, bool kan) => Assert.That(Videocodering.BrowserKan(probe), Is.EqualTo(kan));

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
}
