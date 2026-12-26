using System.Collections.Concurrent;
using System.Diagnostics;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Tests;

/// <summary>Bestandsnamen van een ingepakt seizoen: alle namen, met weinig artikelen en niet deel voor deel wachten.</summary>
public sealed class ArchiefInhoudTests
{
    internal const int Aflevering = 500_000;                 // loopt over 12,5 deel, dus namen beginnen ook midden in een deel
    private const int DeelGrootte = 40_000, Segment = 4_000, Delen = 125;

    private sealed class Bron(int vertraging) : IArtikelBron
    {
        public readonly ConcurrentDictionary<string, byte[]> Artikelen = new();
        public int Aanroepen, Bezig, Meest;
        public async Task<byte[]> HaalBodyAsync(string messageId, CancellationToken ct = default)
        {
            Interlocked.Increment(ref Aanroepen);
            var nu = Interlocked.Increment(ref Bezig);
            lock (Artikelen) Meest = Math.Max(Meest, nu);
            try
            {
                await Task.Delay(vertraging, ct);
                return Artikelen.TryGetValue(messageId, out var a) ? a : throw new ArtikelNietGevonden(messageId);
            }
            finally { Interlocked.Decrement(ref Bezig); }
        }
    }

    private static NzbDocument Seizoen(Bron bron, Func<int, string> naamVan, int herstel = 0)
    {
        var bestanden = new List<NzbBestand>();
        for (var d = 0; d < Delen; d++)
        {
            var stukken = new List<(string, byte[], bool, bool)>();
            for (int pos = d * DeelGrootte, eind = pos + DeelGrootte; pos < eind;)
            {
                var afl = pos / Aflevering;
                var tot = Math.Min(eind, (afl + 1) * Aflevering);
                stukken.Add(($"Serie.S01E{afl + 1:00}.mkv", new byte[tot - pos], pos % Aflevering != 0, tot % Aflevering != 0));
                pos = tot;
            }
            byte[] data = [.. StreamApiTests.Rar5Volume(d, d < Delen - 1, [.. stukken]), .. new byte[herstel]];
            var segmenten = new List<NzbSegment>();
            for (int begin = 0, nr = 1; begin < data.Length; begin += Segment, nr++)
            {
                var stuk = data[begin..Math.Min(data.Length, begin + Segment)];
                bron.Artikelen[$"{d}.{nr}@t"] = YencDecoderTests.Encodeer(stuk, naamVan(d), nr, begin + 1, data.Length);
                segmenten.Add(new(nr, stuk.Length, $"{d}.{nr}@t"));
            }
            bestanden.Add(new NzbBestand(naamVan(d), "p", DateTimeOffset.UtcNow, ["g"], segmenten, naamVan(d), data.Length, []));
        }
        return new NzbDocument(bestanden, new Dictionary<string, string>());
    }

    private static string Deel(int d) => $"serie.part{d + 1:000}.rar";

    [TestCase(0)]
    [TestCase(DeelGrootte / 10)]
    public async Task SeizoenPakket_AlleNamenSnelEnZuinig(int herstelgegevens)
    {
        var bron = new Bron(20);
        var klok = Stopwatch.StartNew();
        var namen = await new StreamSessies(() => bron).InhoudAsync(Seizoen(bron, Deel, herstelgegevens), null, CancellationToken.None);
        TestContext.Out.WriteLine($"{klok.ElapsedMilliseconds} ms, {bron.Aanroepen} artikelen, {bron.Meest} tegelijk");

        Assert.Multiple(() =>
        {
            Assert.That(namen.Select(n => n.Naam), Is.EqualTo(Enumerable.Range(1, Delen * DeelGrootte / Aflevering).Select(i => $"Serie.S01E{i:00}.mkv")));
            Assert.That(namen.Select(n => n.Grootte), Is.All.EqualTo(Aflevering));
            Assert.That(bron.Aanroepen, Is.LessThan(Delen / 4), "leest van elk deel in plaats van te springen");
        });
    }

    [Test]
    public async Task OntbrekendDeel_GeeftWatWelTeLezenIs()
    {
        var bron = new Bron(0);
        var nzb = Seizoen(bron, Deel);
        bron.Artikelen.TryRemove("37.1@t", out _);          // hier eindigt aflevering 3
        var namen = await new StreamSessies(() => bron).InhoudAsync(nzb, null, CancellationToken.None);
        Assert.That(namen.Select(n => n.Naam), Is.EqualTo(new[] { "Serie.S01E01.mkv", "Serie.S01E02.mkv", "Serie.S01E03.mkv" }));
    }

    [Test]
    public async Task MeerdereArchievenDoorElkaar_GeeftAlleenHetEersteDeel()
    {
        var bron = new Bron(0);
        var namen = await new StreamSessies(() => bron).InhoudAsync(Seizoen(bron, d => $"los{d}.rar"), null, CancellationToken.None);
        Assert.That(namen.Select(n => n.Naam), Is.EqualTo(new[] { "Serie.S01E01.mkv" }));
    }
}
