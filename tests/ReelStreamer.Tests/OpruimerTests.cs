using ReelStreamer.Core.Downloaden;

namespace ReelStreamer.Tests;

public class OpruimerTests
{
    private sealed class Klok : TimeProvider
    {
        public DateTimeOffset Nu = DateTimeOffset.UtcNow;
        public override DateTimeOffset GetUtcNow() => Nu;
    }

    [Test]
    public void Gebruik_beschermt_tijdens_en_een_uur_na_het_lezen()
    {
        var klok = new Klok();
        var gebruik = new DownloadGebruik(klok);
        gebruik.Start("a");
        klok.Nu += TimeSpan.FromHours(5);
        Assert.That(gebruik.InGebruik("a"), Is.True);

        gebruik.Stop("a");
        Assert.That(gebruik.InGebruik("a"), Is.True);
        klok.Nu += DownloadGebruik.Nazorg;
        Assert.That(gebruik.InGebruik("a"), Is.False);

        gebruik.Bescherm("a", TimeSpan.FromHours(3));
        klok.Nu += TimeSpan.FromHours(2);
        Assert.That(gebruik.InGebruik("a"), Is.True);
    }
}
