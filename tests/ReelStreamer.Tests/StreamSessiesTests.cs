using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Tests;

public sealed class StreamSessiesTests
{
    private sealed class TimeoutBron : IArtikelBron
    {
        public int Aanroepen;
        public Task<byte[]> HaalBodyAsync(string messageId, CancellationToken ct = default)
        {
            Interlocked.Increment(ref Aanroepen);
            return Task.FromCanceled<byte[]>(new CancellationToken(true));
        }
    }

    [Test]
    public void TimeoutWordtNietOnthouden()
    {
        var bron = new TimeoutBron();
        var sessies = new StreamSessies(() => bron);
        var nzb = new NzbDocument([new NzbBestand("v", "p", DateTimeOffset.UtcNow, ["g"], [new NzbSegment(1, 100, "a@t")], "v.mkv", 100, [])],
            new Dictionary<string, string>());

        for (var i = 0; i < 2; i++)
            Assert.CatchAsync<OperationCanceledException>(async () => await sessies.OpenAsync("x", nzb, null, null, CancellationToken.None));

        Assert.That(bron.Aanroepen, Is.EqualTo(2));
    }
}
