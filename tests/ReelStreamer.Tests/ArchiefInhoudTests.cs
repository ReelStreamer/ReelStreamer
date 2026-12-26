using System.Collections.Concurrent;
using System.Diagnostics;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Tests;

/// <summary>Bestandsnamen van een ingepakt seizoen: alle namen, met weinig artikelen en niet deel voor deel wachten.</summary>
public sealed class ArchiefInhoudTests
{
    internal const int Aflevering = 100_000;                 // loopt over 2,5 deel, dus namen beginnen ook midden in een deel
    private const int DeelGrootte = 40_000, Segment = 4_000, Delen = 60;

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

    private static NzbDocument Seizoen(Bron bron, Func<int, string> naamVan)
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
            var data = StreamApiTests.Rar5Volume(d, d < Delen - 1, [.. stukken]);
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

    [Test]
    public async Task SeizoenPakket_AlleNamenSnelEnZuinig()
    {
        var bron = new Bron(20);
        var klok = Stopwatch.StartNew();
        var namen = await new StreamSessies(() => bron).InhoudAsync(Seizoen(bron, Deel), null, CancellationToken.None);
        TestContext.Out.WriteLine($"{klok.ElapsedMilliseconds} ms, {bron.Aanroepen} artikelen, {bron.Meest} tegelijk");

        Assert.Multiple(() =>
        {
            Assert.That(namen.Select(n => n.Naam), Is.EqualTo(Enumerable.Range(1, Delen * DeelGrootte / Aflevering).Select(i => $"Serie.S01E{i:00}.mkv")));
            Assert.That(namen.Select(n => n.Grootte), Is.All.EqualTo(Aflevering));
            Assert.That(bron.Aanroepen, Is.LessThan(Delen * 3), "leest meer dan de koppen");
            Assert.That(bron.Meest, Is.InRange(2, 6), "te weinig tegelijk, of te veel naast iemand die kijkt");
        });
    }

    [Test]
    public async Task OntbrekendDeel_GeeftAlleenHetEersteDeel()
    {
        var bron = new Bron(0);
        var nzb = Seizoen(bron, Deel);
        bron.Artikelen.TryRemove("30.1@t", out _);
        var namen = await new StreamSessies(() => bron).InhoudAsync(nzb, null, CancellationToken.None);
        Assert.That(namen.Select(n => n.Naam), Is.EqualTo(new[] { "Serie.S01E01.mkv" }));
    }

    [Test]
    public async Task MeerdereArchievenDoorElkaar_GeeftAlleenHetEersteDeel()
    {
        var bron = new Bron(0);
        var namen = await new StreamSessies(() => bron).InhoudAsync(Seizoen(bron, d => $"los{d}.rar"), null, CancellationToken.None);
        Assert.That(namen.Select(n => n.Naam), Is.EqualTo(new[] { "Serie.S01E01.mkv" }));
    }
}
