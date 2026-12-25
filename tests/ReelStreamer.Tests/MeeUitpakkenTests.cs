using System.Collections.Concurrent;
using System.Security.Cryptography;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;

namespace ReelStreamer.Tests;

/// <summary>Uitpakken tijdens het downloaden, met een echt gecomprimeerd en versleuteld archief in delen (wachtwoord "geheim").</summary>
public sealed class MeeUitpakkenTests
{
    private const string Id = "0123456789abcdef";
    private const int SegmentGrootte = 5000;
    private static readonly string Archieven = Path.Combine(TestContext.CurrentContext.TestDirectory, "..", "..", "..", "testdata", "rar");
    private string map = "";
    private DownloadBeheer? beheer;

    [SetUp]
    public void Maak() => Directory.CreateDirectory(map = Path.Combine(Path.GetTempPath(), "nzb-mee-" + Guid.NewGuid().ToString("N")));

    [TearDown]
    public void Ruim() { beheer?.Verwijder(Id); if (Directory.Exists(map)) Directory.Delete(map, recursive: true); }

    /// <summary>Geeft de delen vanaf <c>Dicht</c> pas vrij als de test dat zegt; delen in <c>Kapot</c> bestaan niet.</summary>
    private sealed class Bron(ConcurrentDictionary<string, (int Deel, byte[] Data)> artikelen) : IArtikelBron
    {
        public readonly TaskCompletionSource Open = new(TaskCreationOptions.RunContinuationsAsynchronously);
        public int Dicht = int.MaxValue;
        public int Kapot = -1;

        public async Task<byte[]> HaalBodyAsync(string messageId, CancellationToken ct = default)
        {
            var (deel, data) = artikelen[messageId];
            if (deel >= Dicht) await Open.Task.WaitAsync(ct);
            return deel == Kapot ? throw new ArtikelNietGevonden(messageId) : data;
        }
    }

    private sealed class Nep7z : IUitpakker
    {
        public int Keren;
        public Task<(UitpakUitslag Uitslag, string Melding)> PakUitAsync(string archief, string doel, string? wachtwoord, CancellationToken ct)
        {
            Keren++;
            Directory.CreateDirectory(doel);
            File.WriteAllText(Path.Combine(doel, "via7z.mkv"), "x");
            return Task.FromResult((UitpakUitslag.Ok, ""));
        }
    }

    private sealed class NepPar2 : IHersteller { public Task<bool> HerstelAsync(string par2Index, CancellationToken ct) => Task.FromResult(true); }

    private static Unrar EchteUnrar()
    {
        if (Unrar.Zoek() is { } u) return u;
        Assert.Ignore("unrar staat niet op deze computer.");
        throw new InvalidOperationException();
    }

    private static (NzbDocument Nzb, Bron Bron, int Delen) Release()
    {
        var artikelen = new ConcurrentDictionary<string, (int, byte[])>();
        var delen = Directory.GetFiles(Archieven, "mee.part*.rar").Order(StringComparer.Ordinal).ToList();
        var bestanden = delen.Select((pad, d) => Bestand(Path.GetFileName(pad), File.ReadAllBytes(pad), d)).ToList();
        bestanden.Add(Bestand("mee.par2", [1, 2, 3], 0));
        bestanden.Reverse();            // de NZB hoeft niet op volgorde te staan
        return (new NzbDocument(bestanden, new Dictionary<string, string>()), new Bron(artikelen), delen.Count);

        NzbBestand Bestand(string naam, byte[] data, int deel)
        {
            var segmenten = data.Chunk(SegmentGrootte).Select((stuk, i) =>
            {
                var id = $"{naam}-{i}@test";
                artikelen[id] = (deel, YencDecoderTests.Encodeer(stuk, naam, i + 1, (long)i * SegmentGrootte + 1, data.Length));
                return new NzbSegment(i + 1, stuk.Length, id);
            }).ToList();
            return new($"\"{naam}\"", "p", DateTimeOffset.UtcNow, ["a.b.test"], segmenten, naam, data.Length, []);
        }
    }

    private async Task<DownloadStatus> WachtAsync(Func<DownloadStatus, bool> tot)
    {
        for (var i = 0; i < 400; i++)
        {
            if (beheer!.Status(Id) is { } s && (tot(s) || s.Fase is "klaar" or "fout")) return s;
            await Task.Delay(25);
        }
        return beheer!.Status(Id)!;
    }

    [Test, CancelAfter(30000)]
    public async Task FilmSpeeltTerwijlDeDownloadNogLoopt()
    {
        var unrar = EchteUnrar();
        var (nzb, bron, delen) = Release();
        bron.Dicht = delen - 1;
        var zeven = new Nep7z();
        string? onthouden = null;
        beheer = new DownloadBeheer(map, () => bron, () => zeven, () => null, werkte: (_, ww) => onthouden = ww, meeUitpakker: () => unrar);

        beheer.Start(Id, nzb, ["fout", "geheim"], alles: true);
        GroeiendeVideo? film = null;
        for (var i = 0; i < 400 && (film = beheer.Groeiend(Id)) is null; i++) await Task.Delay(25);

        Assert.That(film, Is.Not.Null, "de film hoort te kunnen beginnen terwijl het laatste deel nog moet komen");
        Assert.That(beheer.Status(Id)!.Fase, Is.EqualTo("downloaden"));
        Assert.That(film!.Geschreven, Is.LessThan(film.Grootte));

        await using var speler = film.Open();
        using var som = IncrementalHash.CreateHash(HashAlgorithmName.SHA256);
        var buf = new byte[65536];
        var gelezen = 0L;
        while (gelezen < 1 << 20) { var n = await speler.ReadAsync(buf); som.AppendData(buf, 0, n); gelezen += n; }
        bron.Open.SetResult();
        for (int n; (n = await speler.ReadAsync(buf)) > 0; gelezen += n) som.AppendData(buf, 0, n);
        var klaar = await WachtAsync(_ => false);

        Assert.That(klaar.Fase, Is.EqualTo("klaar"), klaar.Melding);
        Assert.That(klaar.Video, Is.EqualTo("film.mkv"));
        Assert.That(gelezen, Is.EqualTo(film.Grootte));
        Assert.That(som.GetHashAndReset(), Is.EqualTo(SHA256.HashData(await File.ReadAllBytesAsync(beheer.VideoPad(Id)!))));
        Assert.That(beheer.Bestanden(Id).Select(b => b.Naam), Is.EquivalentTo(new[] { "film.mkv", "film.srt" }), "ondertitel wel, programma niet");
        Assert.That(zeven.Keren, Is.Zero, "niet nog een keer uitpakken");
        Assert.That(onthouden, Is.EqualTo("geheim"));
        Assert.That(beheer.Groeiend(Id), Is.Null, "klaar: voortaan het gewone bestand");
    }

    [Test, CancelAfter(30000)]
    public async Task KapotDeelGaatVerderOpDeGewoneManier()
    {
        var unrar = EchteUnrar();
        var (nzb, bron, delen) = Release();
        bron.Kapot = delen / 2;
        var zeven = new Nep7z();
        beheer = new DownloadBeheer(map, () => bron, () => zeven, () => new NepPar2(), meeUitpakker: () => unrar);
        beheer.Start(Id, nzb, ["geheim"], alles: true);
        var klaar = await WachtAsync(_ => false);
        Assert.That((klaar.Fase, klaar.Video, klaar.Speelbaar), Is.EqualTo(("klaar", "via7z.mkv", false)), klaar.Melding);
        Assert.That(zeven.Keren, Is.EqualTo(1));
        Assert.That(beheer.Groeiend(Id), Is.Null);
    }

    [Test, CancelAfter(30000)]
    public async Task VerkeerdWachtwoordEnGeenUnrarGaanVerderOpDeGewoneManier([Values] bool metUnrar)
    {
        var unrar = metUnrar ? EchteUnrar() : null;
        var (nzb, bron, _) = Release();
        var zeven = new Nep7z();
        beheer = new DownloadBeheer(map, () => bron, () => zeven, () => null, meeUitpakker: () => unrar);
        beheer.Start(Id, nzb, ["fout"], alles: true);
        Assert.That((await WachtAsync(_ => false)).Video, Is.EqualTo("via7z.mkv"));
    }

    [Test, CancelAfter(30000)]
    public async Task StoppenTijdensHetUitpakkenRuimtAllesOp()
    {
        var unrar = EchteUnrar();
        var (nzb, bron, delen) = Release();
        bron.Dicht = delen - 1;
        beheer = new DownloadBeheer(map, () => bron, () => null, () => null, meeUitpakker: () => unrar);
        beheer.Start(Id, nzb, ["geheim"]);
        for (var i = 0; i < 400 && beheer.Groeiend(Id) is null; i++) await Task.Delay(25);
        beheer.Verwijder(Id);
        for (var i = 0; i < 80 && Directory.Exists(Path.Combine(map, "download", Id)); i++) { await Task.Delay(50); beheer.Verwijder(Id); }
        Assert.That(Directory.Exists(Path.Combine(map, "download", Id)), Is.False);
    }

    [TestCase("x.part10.rar|x.part2.rar|x.part1.rar|y.part1.rar|x.nfo", "x.part1.rar|x.part2.rar|x.part10.rar")]
    [TestCase("x.r01|x.r00|x.s00|x.rar|x.r99", "x.rar|x.r00|x.r01|x.r99|x.s00")]
    [TestCase("x.7z.001|x.7z.002", "")]
    [TestCase("x.zip", "")]
    public void DelenOpVolgorde(string namen, string verwacht)
    {
        var lijst = namen.Split('|').Select(n => new NzbBestand(n, "p", DateTimeOffset.UnixEpoch, [], [], n, 1, []));
        Assert.That(string.Join('|', MeeUitpakken.Delen(lijst).Select(b => b.Bestandsnaam)), Is.EqualTo(verwacht));
    }

    [Test]
    public void TweeVideosInHetArchiefIsNietTeKiezen()
    {
        const string een = "        Name: a.mkv\r\n        Type: File\r\n        Size: 100\r\n Compression: RAR 5.0(v50) -m3\r\n";
        Assert.That(Unrar.KiesVideo(een), Is.EqualTo(new ArchiefVideo("a.mkv", 100, false)));
        Assert.That(Unrar.KiesVideo(een + een.Replace("a.mkv", "sample.mkv")), Is.Null);
    }

    [Test]
    public void MkvVerwijstNietMeerNaarAchteren()
    {
        byte[] ebml = [0x1A, 0x45, 0xDF, 0xA3, 0x82, 1, 2], segment = [0x18, 0x53, 0x80, 0x67, 0x01, 0, 0, 0, 0, 0, 1, 0];
        byte[] seekHead = [0x11, 0x4D, 0x9B, 0x74, 0x88, 1, 2, 3, 4, 5, 6, 7, 8], cluster = [0x1F, 0x43, 0xB6, 0x75, 0x84, 9, 9, 9, 9, 9, 9, 9];
        byte[] film = [.. ebml, .. segment, .. seekHead, .. cluster];
        var (plek, leeg) = MkvBegin.ZonderVerwijzingen(new MemoryStream(film), film.Length).Single();
        Assert.That(plek, Is.EqualTo(ebml.Length + segment.Length));
        Assert.That(leeg, Is.EqualTo(new byte[] { 0xEC, 0x01, 0, 0, 0, 0, 0, 0, 4 }), "leeg blok, samen precies even lang als de SeekHead");
        Assert.That(MkvBegin.ZonderVerwijzingen(new MemoryStream(new byte[100]), 100), Is.Empty, "geen MKV: niets veranderen");
    }
}
