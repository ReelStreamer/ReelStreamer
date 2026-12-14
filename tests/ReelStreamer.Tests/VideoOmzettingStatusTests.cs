using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class VideoOmzettingStatusTests
{
    [Test]
    public void BewaartDeLaatstGekozenEncoderregel()
    {
        var status = new VideoOmzettingStatus();
        Assert.That(status.Lees(), Is.EqualTo(new VideoOmzettingStatusSnapshot(null, null)));

        status.Bewaar("Video-omzetting: broncodec hevc, pixel-formaat yuv420p10le, kleurtransfer smpte2084, encoder h264_vaapi");
        status.Bewaar("Video-omzetting: broncodec h264, pixel-formaat yuv420p, kleurtransfer bt709, encoder kopiëren");

        var laatst = status.Lees();
        Assert.Multiple(() =>
        {
            Assert.That(laatst.Bericht, Does.Contain("encoder kopiëren"));
            Assert.That(laatst.Wanneer, Is.Not.Null);
        });
    }
}
