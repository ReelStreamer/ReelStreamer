using System.Collections.Concurrent;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Tests;

public class NzbStreamTests
{
    /// <summary>Artikelbron in het geheugen: telt hoe vaak elk artikel is opgehaald.</summary>
    private sealed class NepBron : IArtikelBron
    {
        public ConcurrentDictionary<string, byte[]> Artikelen { get; } = new();
        public ConcurrentDictionary<string, int> Gehaald { get; } = new();
        public bool Storing { get; set; }
        public Task<byte[]> HaalBodyAsync(string id, CancellationToken ct = default)
        {
            Gehaald.AddOrUpdate(id, 1, (_, n) => n + 1);
            if (Storing) return Task.FromException<byte[]>(new IOException("verbinding weg"));
            return Artikelen.TryGetValue(id, out var a) ? Task.FromResult(a) : Task.FromException<byte[]>(new ArtikelNietGevonden(id));
        }
    }

    private static (NzbBestand, NepBron, byte[]) Maak(int grootte, int deel, int[]? weglaten = null)
    {
        var data = new byte[grootte];
        new Random(grootte).NextBytes(data);
        var bron = new NepBron();
        var segmenten = new List<NzbSegment>();
        for (int nr = 1, begin = 0; begin < grootte; nr++, begin += deel)
        {
            var stuk = data.AsSpan(begin, Math.Min(deel, grootte - begin)).ToArray();
            var id = $"s{nr}@test";
            segmenten.Add(new NzbSegment(nr, stuk.Length, id));
            if (weglaten?.Contains(nr) != true)
                bron.Artikelen[id] = YencDecoderTests.Encodeer(stuk, "film.mkv", deel: nr, begin: begin + 1, totaal: grootte);
        }
        var bestand = new NzbBestand("\"film.mkv\"", "p", DateTimeOffset.UnixEpoch, ["a.b"], segmenten, "film.mkv", grootte, []);
        return (bestand, bron, data);
    }

    [Test]
    public async Task OntbrekendStuk_WordtNullen_EnDeRestKlopt()
    {
        var (b, bron, data) = Maak(700_000, 7_000, weglaten: [11, 40]);
        await using var s = await NzbStream.OpenAsync(b, bron);
        var uit = new MemoryStream();
        await s.CopyToAsync(uit, 3_333);
        foreach (var nr in new[] { 11, 40 }) Array.Clear(data, (nr - 1) * 7_000, 7_000);
        Assert.That(uit.ToArray(), Is.EqualTo(data));
    }

    [Test]
    public async Task VeelStukkenOpRijWeg_GeeftEenFout()
    {
        var (b, bron, _) = Maak(700_000, 7_000, weglaten: [20, 21, 22, 23, 24]);
        await using var s = await NzbStream.OpenAsync(b, bron);
        Assert.ThrowsAsync<IOException>(() => s.CopyToAsync(Stream.Null, 3_333));
    }

    [Test]
    public async Task TijdelijkeNetwerkfout_WordtNietOnthouden()
    {
        var (b, bron, data) = Maak(100_000, 7_000);
        await using var s = await NzbStream.OpenAsync(b, bron, vooruit: 0);
        bron.Storing = true;
        s.Position = 30_000;
        Assert.CatchAsync<IOException>(async () => _ = await s.ReadAsync(new byte[10]));
        bron.Storing = false;
        var buf = new byte[10];
        await s.ReadExactlyAsync(buf);
        Assert.That(buf, Is.EqualTo(data[30_000..30_010]));
    }

    [Test]
    public async Task HeleBestand_LeestIdentiek()
    {
        var (b, bron, data) = Maak(100_000, 7_000);
        await using var s = await NzbStream.OpenAsync(b, bron);
        var uit = new MemoryStream();
        await s.CopyToAsync(uit, 3_333);
        Assert.Multiple(() =>
        {
            Assert.That(s.Length, Is.EqualTo(data.Length));
            Assert.That(uit.ToArray(), Is.EqualTo(data));
        });
    }

    [TestCase(0)]
    [TestCase(6_999)]
    [TestCase(7_000)]
    [TestCase(55_555)]
    [TestCase(99_990)]
    public async Task Zoeken_LeestVanafJuistePositie(long waar)
    {
        var (b, bron, data) = Maak(100_000, 7_000);
        await using var s = await NzbStream.OpenAsync(b, bron, vooruit: 0);
        s.Seek(waar, SeekOrigin.Begin);
        var buf = new byte[10];
        var n = await s.ReadAsync(buf);
        Assert.That(buf.AsSpan(0, n).SequenceEqual(data.AsSpan((int)waar, n)), Is.True);
    }

    [Test]
    public async Task Zoeken_HaaltAlleenNodigeSegmentenOp()
    {
        var (b, bron, _) = Maak(700_000, 7_000);
        await using var s = await NzbStream.OpenAsync(b, bron, vooruit: 0);
        s.Position = 500_000;
        _ = await s.ReadAsync(new byte[100]);
        Assert.That(bron.Gehaald.Keys.Order(), Is.EqualTo(new[] { "s1@test", "s72@test" }));
    }

    [Test]
    public async Task VooruitLaden_HaaltVolgendeSegmentenAlOp()
    {
        var (b, bron, _) = Maak(1_000_000, 7_000);
        await using var s = await NzbStream.OpenAsync(b, bron, vooruit: 3);
        var buf = new byte[4096];
        while (s.Position < NzbStream.DoorlopendVoorVooruit + 10_000) _ = await s.ReadAsync(buf);
        var nu = (int)(s.Position / 7_000) + 1;
        await Task.Delay(200);
        Assert.That(bron.Gehaald.Keys, Is.SupersetOf(Enumerable.Range(nu + 1, 2).Select(i => $"s{i}@test")));
    }

    [Test]
    public async Task LosseKleineLezingen_LadenNietVooruit()
    {
        var (b, bron, _) = Maak(1_000_000, 7_000);
        await using var s = await NzbStream.OpenAsync(b, bron, vooruit: 8);
        _ = await s.ReadAsync(new byte[20]);
        s.Position = 500_000;
        _ = await s.ReadAsync(new byte[20]);
        await Task.Delay(200);
        Assert.That(bron.Gehaald.Count, Is.EqualTo(2));
    }

    [Test]
    public async Task OntbrekendArtikel_GeeftNullen()
    {
        var (b, bron, _) = Maak(50_000, 7_000, weglaten: [3]);
        await using var s = await NzbStream.OpenAsync(b, bron, vooruit: 0);
        s.Position = 15_000;
        var buf = Enumerable.Repeat((byte)1, 10).ToArray();
        await s.ReadExactlyAsync(buf);
        Assert.That(buf, Is.All.Zero);
    }

    [Test]
    public async Task VoorbijHetEinde_GeeftNul()
    {
        var (b, bron, _) = Maak(10_000, 7_000);
        await using var s = await NzbStream.OpenAsync(b, bron);
        s.Position = 10_000;
        Assert.That(await s.ReadAsync(new byte[10]), Is.EqualTo(0));
    }

    /// <summary>Zoals echt op Usenet gevonden: kop en staart zijn er, de inhoud ontbreekt.</summary>
    [Test]
    public void LeegEersteStuk_IsEenBeschadigdBestand_GeenOnbekendeFout()
    {
        var (b, bron, _) = Maak(50_000, 7_000);
        bron.Artikelen["s1@test"] = "=ybegin part=1 total=8 line=128 size=50000 name=film.mkv\r\n=ypart begin=1 end=7000\r\n=yend size=7000 part=1\r\n"u8.ToArray();
        Assert.ThrowsAsync<BestandBeschadigd>(() => NzbStream.OpenAsync(b, bron));
        bron.Storing = true;
        Assert.ThrowsAsync<IOException>(() => NzbStream.OpenAsync(b, bron), "een verbindingsfout is iets anders");
    }
}
