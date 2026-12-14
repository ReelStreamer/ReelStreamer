using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Tests;

public class SoftwareOmzettingTests
{
    [TestCase("mpeg4", true)]
    [TestCase("wmv3", true)]
    [TestCase("hevc", false)]
    public void Oude_codecs_gaan_zonder_gpu_via_de_processor(string codec, bool verwacht)
        => Assert.That(Videocodering.Software(new VideoBron(codec, "yuv420p", "onbekend"))?.Naam == "libx264", Is.EqualTo(verwacht));
}
