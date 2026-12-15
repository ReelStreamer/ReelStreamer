using System.Text;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Yenc;

namespace ReelStreamer.Tests;

public class NntpTests
{
    private static NntpInstellingen Inst(NepNewsserver s, int max = 4, string? gebruiker = null, string? wachtwoord = null)
        => new("127.0.0.1", s.Poort, Ssl: false, gebruiker, wachtwoord, max) { Timeout = TimeSpan.FromSeconds(5) };

    [Test]
    public async Task Xover_SlaatEenTeLangeRegelOverEnBehoudtDeVerbinding()
    {
        await using var server = new NepNewsserver();
        server.Groepen["spots"] = new()
        {
            [1] = ["Begin", "Spotter", "2026-12-15", "<begin@test>"],
            [2] = [new string('x', 160 * 1024), "Spotter", "2026-12-15", "<lang@test>"],
            [3] = ["Volgende", "Spotter", "2026-12-15", "<volgende@test>"],
        };
        server.Artikelen["volgende@test"] = "vervolg\r\n"u8.ToArray();
        await using var verbinding = await NntpVerbinding.VerbindAsync(Inst(server), CancellationToken.None);
        await verbinding.GroepAsync("spots", CancellationToken.None);

        var regels = await verbinding.XoverAsync(1, 3, CancellationToken.None);

        Assert.That(regels.Select(r => r.MessageId), Is.EqualTo(new[] { "<begin@test>", "<volgende@test>" }));
        Assert.That(await verbinding.StatAsync("volgende@test", CancellationToken.None), Is.True);
    }

    [Test]
    public async Task Body_MetPuntAanHetBegin_WordtUnstuffed()
    {
        await using var server = new NepNewsserver();
        server.Artikelen["a@test"] = Encoding.ASCII.GetBytes("regel1\r\n.punt\r\n..twee\r\nlaatste\r\n");
        await using var pool = new NntpPool(Inst(server));
        var body = await pool.HaalBodyAsync("<a@test>");
        Assert.That(Encoding.ASCII.GetString(body), Is.EqualTo("regel1\r\n.punt\r\n..twee\r\nlaatste\r\n"));
    }

    [Test]
    public async Task OnbekendArtikel_GeeftArtikelNietGevonden_EnVerbindingBlijftBruikbaar()
    {
        await using var server = new NepNewsserver();
        server.Artikelen["ok@test"] = "x\r\n"u8.ToArray();
        await using var pool = new NntpPool(Inst(server, max: 1));
        Assert.ThrowsAsync<ArtikelNietGevonden>(() => pool.HaalBodyAsync("weg@test"));
        Assert.That(await pool.HaalBodyAsync("ok@test"), Is.Not.Empty);
        Assert.That(server.Verbindingen, Is.EqualTo(1));
    }

    [Test]
    public async Task Inloggen_GoedEnFout()
    {
        await using var server = new NepNewsserver { Gebruiker = "jan", Wachtwoord = "geheim" };
        server.Artikelen["a@test"] = "x\r\n"u8.ToArray();
        await using (var goed = new NntpPool(Inst(server, gebruiker: "jan", wachtwoord: "geheim")))
            Assert.That(await goed.HaalBodyAsync("a@test"), Is.Not.Empty);
        await using var fout = new NntpPool(Inst(server, gebruiker: "jan", wachtwoord: "fout"));
        var e = Assert.ThrowsAsync<NntpFout>(() => fout.HaalBodyAsync("a@test"));
        Assert.That(e!.Code, Is.EqualTo(481));
    }

    [Test]
    public async Task Pool_BlijftBinnenMaximum_BijVeelParallelleVerzoeken()
    {
        await using var server = new NepNewsserver();
        for (var i = 0; i < 40; i++) server.Artikelen[$"{i}@test"] = Encoding.ASCII.GetBytes(new string('x', 5000) + "\r\n");
        await using var pool = new NntpPool(Inst(server, max: 3));
        var resultaten = await Task.WhenAll(Enumerable.Range(0, 40).Select(i => pool.HaalBodyAsync($"{i}@test")));
        Assert.Multiple(() =>
        {
            Assert.That(resultaten, Has.All.Length.EqualTo(5002));
            Assert.That(server.MaxTegelijk, Is.LessThanOrEqualTo(3));
            Assert.That(pool.Open, Is.LessThanOrEqualTo(3));
        });
    }

    [Test]
    public async Task VerbrokenVerbinding_WordtHersteldMetNieuweVerbinding()
    {
        await using var server = new NepNewsserver { SluitNaBodies = 1 };
        server.Artikelen["a@test"] = "een\r\n"u8.ToArray();
        server.Artikelen["b@test"] = "twee\r\n"u8.ToArray();
        await using var pool = new NntpPool(Inst(server, max: 1));
        await pool.HaalBodyAsync("a@test");
        var b = await pool.HaalBodyAsync("b@test");          // eerste verbinding is dicht: opnieuw
        Assert.Multiple(() =>
        {
            Assert.That(Encoding.ASCII.GetString(b), Is.EqualTo("twee\r\n"));
            Assert.That(server.Verbindingen, Is.EqualTo(2));
        });
    }

    [Test]
    public async Task Pool_HersteltEenTimeOutTijdensDeEersteNntpBegroeting()
    {
        await using var server = new NepNewsserver { GeenBegroetingBijVerbindingen = 1 };
        server.Artikelen["a@test"] = "hoi\r\n"u8.ToArray();
        var instellingen = Inst(server, max: 1) with { Timeout = TimeSpan.FromMilliseconds(100) };
        await using var pool = new NntpPool(instellingen);

        var body = await pool.HaalBodyAsync("a@test").WaitAsync(TimeSpan.FromSeconds(5));

        Assert.Multiple(() =>
        {
            Assert.That(Encoding.ASCII.GetString(body), Is.EqualTo("hoi\r\n"));
            Assert.That(server.Verbindingen, Is.EqualTo(2));
        });
    }

    [Test]
    public async Task MeerdereVerbrokenVerbindingen_TweedePogingNeemtEenVerse()
    {
        await using var server = new NepNewsserver { SluitNaBodies = 1 };
        foreach (var n in new[] { "a", "b", "c", "d" }) server.Artikelen[$"{n}@test"] = "x\r\n"u8.ToArray();
        await using var pool = new NntpPool(Inst(server, max: 3));
        // Drie verbindingen tegelijk; daarna heeft de server ze allemaal gesloten, zoals na een tijd stilstaan.
        await Task.WhenAll(pool.HaalBodyAsync("a@test"), pool.HaalBodyAsync("b@test"), pool.HaalBodyAsync("c@test"));
        Assert.That(await pool.HaalBodyAsync("d@test"), Is.Not.Empty);
        Assert.That(pool.Open, Is.EqualTo(1), "de dode verbindingen zijn opgeruimd");
    }

    [TestCase("")]
    [TestCase("a b@test")]
    [TestCase("a\r\nQUIT@test")]
    public async Task OngeldigeMessageId_WordtGeweigerd(string id)
    {
        await using var server = new NepNewsserver();
        await using var pool = new NntpPool(Inst(server));
        Assert.ThrowsAsync<ArgumentException>(() => pool.HaalBodyAsync(id));
    }

    [Test]
    public async Task YencArtikel_ViaNntp_DecodeertIdentiek()
    {
        var data = new byte[50_000];
        new Random(3).NextBytes(data);
        await using var server = new NepNewsserver();
        server.Artikelen["y@test"] = YencDecoderTests.Encodeer(data, "film.mkv");
        await using var pool = new NntpPool(Inst(server));
        var body = await pool.HaalBodyAsync("y@test");
        var doel = new byte[data.Length];
        YencDecoder.Decodeer(body, doel, out var n);
        Assert.That(doel.AsSpan(0, n).SequenceEqual(data), Is.True);
    }

    [Test]
    public async Task Pool_AfgebrokenWachtendVerzoek_LektGeenPlek()
    {
        await using var server = new NepNewsserver();
        server.Artikelen["a@test"] = Encoding.ASCII.GetBytes("hoi\r\n");
        await using var pool = new NntpPool(Inst(server, max: 1));
        using var stop = new CancellationTokenSource();
        stop.Cancel();
        Assert.That(async () => await pool.HaalBodyAsync("a@test", stop.Token), Throws.InstanceOf<OperationCanceledException>());
        // De enige plek is weer vrij: deze lukt binnen redelijke tijd.
        var body = await pool.HaalBodyAsync("a@test").WaitAsync(TimeSpan.FromSeconds(5));
        Assert.That(body, Has.Length.EqualTo(5));
    }

    [Test]
    public async Task Pool_430_HoudtVerbindingVoorVolgendeVerzoeken()
    {
        await using var server = new NepNewsserver();
        server.Artikelen["a@test"] = Encoding.ASCII.GetBytes("hoi\r\n");
        await using var pool = new NntpPool(Inst(server, max: 1));
        for (var i = 0; i < 5; i++)
            Assert.That(async () => await pool.HaalBodyAsync($"weg{i}@test"), Throws.TypeOf<ArtikelNietGevonden>());
        Assert.That(await pool.HaalBodyAsync("a@test"), Has.Length.EqualTo(5));
        Assert.That(pool.Open, Is.EqualTo(1), "430 gooit de verbinding niet weg");
    }
}
