using System.Collections.Concurrent;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;

namespace ReelStreamer.Tests;

public sealed class DownloadConcurrencyTests
{
    private sealed class TrageBron(IReadOnlyDictionary<string, byte[]> artikelen) : IArtikelBron
    {
        private int actief;
        private int maximum;

        public int Maximum => Volatile.Read(ref maximum);

        public async Task<byte[]> HaalBodyAsync(string messageId, CancellationToken ct = default)
        {
            var nu = Interlocked.Increment(ref actief);
            int gezien;
            while (nu > (gezien = Volatile.Read(ref maximum)) && Interlocked.CompareExchange(ref maximum, nu, gezien) != gezien) { }
            try
            {
                await Task.Delay(120, ct);
                return artikelen[messageId];
            }
            finally { Interlocked.Decrement(ref actief); }
        }
    }

    [Test]
    public async Task DownloadGebruiktHetIngesteldeAantalStreamverbindingen()
    {
        const int streamverbindingen = 16;
        const int aantalSegmenten = 40;
        const int segmentGrootte = 1024;
        var id = "0123456789abcdef";
        var map = Path.Combine(Path.GetTempPath(), "nzb-download-concurrency-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(map);
        var data = Enumerable.Range(1, aantalSegmenten)
            .Select(n => Enumerable.Repeat((byte)n, segmentGrootte).ToArray()).ToArray();
        var artikelen = new ConcurrentDictionary<string, byte[]>();
        var segmenten = new List<NzbSegment>();
        for (var i = 0; i < aantalSegmenten; i++)
        {
            var berichtId = $"deel{i + 1}@test";
            artikelen[berichtId] = YencDecoderTests.Encodeer(data[i], "film.mkv", i + 1, (long)i * segmentGrootte + 1, (long)aantalSegmenten * segmentGrootte);
            segmenten.Add(new NzbSegment(i + 1, segmentGrootte, berichtId));
        }
        var bron = new TrageBron(artikelen);
        var nzb = new NzbDocument(
            [new NzbBestand("\"film.mkv\"", "poster", DateTimeOffset.UtcNow, ["a.b.test"], segmenten, "film.mkv", (long)aantalSegmenten * segmentGrootte, [])],
            new Dictionary<string, string>());
        var beheer = new DownloadBeheer(map, () => bron, () => null, () => null, paralleliteit: () => streamverbindingen);

        try
        {
            beheer.Start(id, nzb, []);
            DownloadStatus? status = null;
            for (var poging = 0; poging < 250; poging++)
            {
                status = beheer.Status(id);
                if (status?.Fase is "klaar" or "fout") break;
                await Task.Delay(20);
            }

            Assert.That(status?.Fase, Is.EqualTo("klaar"), status?.Melding);
            Assert.That(bron.Maximum, Is.EqualTo(streamverbindingen));
        }
        finally
        {
            beheer.Verwijder(id);
            if (Directory.Exists(map)) Directory.Delete(map, recursive: true);
        }
    }
}
