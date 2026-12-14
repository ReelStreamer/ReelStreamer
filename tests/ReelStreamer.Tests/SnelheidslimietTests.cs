using System.Diagnostics;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public sealed class SnelheidslimietTests
{
    [Test]
    public async Task GemetenSnelheidBlijftBinnenTienProcent()
    {
        var limiet = new Snelheidslimiet();
        limiet.Stel(2, 0);
        var klok = Stopwatch.StartNew();
        // Vier "verbindingen" tegelijk delen dezelfde limiet: samen 4 MB bij 2 MB/s.
        await Task.WhenAll(Enumerable.Range(0, 4).Select(async _ =>
        {
            for (var i = 0; i < 20; i++) await limiet.NaOntvangstAsync(50_000, CancellationToken.None);
        }));
        Assert.That(4 / klok.Elapsed.TotalSeconds, Is.EqualTo(2).Within(0.2));
    }

    [Test]
    public void NulIsOnbeperktEnRichtingenZijnLos()
    {
        var limiet = new Snelheidslimiet();
        limiet.Stel(0, 0.1);
        Assert.That(limiet.NaOntvangstAsync(10_000_000, CancellationToken.None).IsCompleted, Is.True);
        Assert.That(SnelheidRoutes.Geldig(0) && SnelheidRoutes.Geldig(2.5), Is.True);
        Assert.That(SnelheidRoutes.Geldig(0.01) || SnelheidRoutes.Geldig(-1), Is.False);
    }
}
