using System.IO.Compression;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Rar;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Core.Streamen;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

/// <summary>Seizoenspakketten: één keer lezen, bewaren en kant-en-klaar in de lijst voor ontvangers.</summary>
public sealed class PakketTests
{
    private string map = "";
    [SetUp] public void Maak() => map = Directory.CreateTempSubdirectory("pakket").FullName;
    [TearDown] public void Weg() { Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools(); Directory.Delete(map, true); }

    private sealed class Bron : IArtikelBron
    {
        public readonly Dictionary<string, byte[]> Artikelen = [];
        public bool Kapot;
        public int Aanroepen;
        public Task<byte[]> HaalBodyAsync(string messageId, CancellationToken ct = default)
        {
            Interlocked.Increment(ref Aanroepen);
            if (Kapot) throw new NntpFout(400, "weg");
            return Task.FromResult(Artikelen.TryGetValue(messageId, out var a) ? a : throw new ArtikelNietGevonden(messageId));
        }
    }

    private static SpotKop Kop(string id, string titel, int dagenOud) =>
        new(id, titel, "", "P", 0, ["a9", "z1"], 1000, DateTimeOffset.UtcNow.AddDays(-dagenOud), 7, true, "S");

    private static async Task ZetNzbAsync(SpotIndex index, Bron bron, string spot, params string[] bestanden)
    {
        var xml = "<?xml version=\"1.0\"?><nzb xmlns=\"http://www.newzbin.com/DTD/2003/nzb\">" + string.Concat(bestanden.Select((b, i) =>
            $"<file poster=\"p\" date=\"1\" subject=\"&quot;{b}&quot; yEnc (1/1)\"><groups><group>g</group></groups><segments><segment bytes=\"10\" number=\"1\">{spot}{i}</segment></segments></file>")) + "</nzb>";
        using var z = new MemoryStream();
        using (var d = new DeflateStream(z, CompressionLevel.Optimal, leaveOpen: true)) d.Write(Encoding.UTF8.GetBytes(xml));
        var uit = new List<byte>();
        foreach (var b in z.ToArray())
            uit.AddRange(b switch { 0 => "=A"u8, (byte)'\r' => "=B"u8, (byte)'\n' => "=C"u8, (byte)'=' => "=D"u8, _ => [b] });
        bron.Artikelen["nzb-" + spot] = [.. uit];
        await index.ZetDetailAsync(spot, "{\"messageId\":\"" + spot + "\",\"titel\":\"t\",\"beschrijving\":\"\",\"tag\":\"\",\"poster\":\"p\",\"categorie\":0,\"subCats\":[],\"grootte\":1,\"nzb\":[\"nzb-" + spot + "\"],\"afbeelding\":[],\"geverifieerd\":true,\"datum\":\"2026-01-01T00:00:00+00:00\"}");
    }

    private PakketLezer Lezer(SpotIndex index, Bron bron) => new(index,
        new SpotVoorlader(index, new AfbeeldingCache(Path.Combine(map, "img"), () => null!, () => null!, () => null), () => null!, () => bron),
        new StreamSessies(() => bron), new BekendeWachtwoorden(new WachtwoordBoek(map), index, () => new WachtwoordInstellingen()), () => bron);

    [TestCase("Serie.S02E03.1080p.mkv", "Serie S02", 2, 3)]
    [TestCase("map/Serie 2x04.mkv", "Serie", 2, 4)]
    [TestCase("Afl 5.mkv", "Serie Seizoen 3 compleet", 3, 5)]
    [TestCase("film.mkv", "Serie S02", null, null)]
    public void Aflevering_UitBestandsnaam(string bestand, string titel, int? seizoen, int? nummer)
    {
        var a = SerieKeuze.Aflevering(bestand, titel);
        Assert.That((a?.Seizoen, a?.Nummer), Is.EqualTo((seizoen, nummer)));
    }

    [Test]
    public async Task Pakket_WordtEenKeerGelezenEnVultAlleenAanWatErNietLosIs()
    {
        using var index = new SpotIndex(map);
        var bron = new Bron();
        await index.BewaarAsync("free.pt", 9, [Kop("los@s", "Testshow S02E01 1080p", 1), Kop("pak@s", "Testshow S02 1080p", 2), Kop("4k@s", "Testshow S02 2160p", 0)], []);
        await ZetNzbAsync(index, bron, "pak@s", "Testshow.S02E01.mkv", "Testshow.S02E02.mkv", "sample-Testshow.S02E02.mkv", "info.nfo");

        var werk = index.PakkettenTeLezen();
        Assert.That(werk.Select(w => w.MessageId), Is.EqualTo(new[] { "pak@s" }), "4K is niet nodig als er 1080p is");
        await Lezer(index, bron).LeesAsync(werk, default);
        Assert.That(index.PakkettenTeLezen(), Is.Empty);

        var keuze = index.Keuze(index.Afleveringen("testshow"));
        Assert.Multiple(() =>
        {
            Assert.That(keuze.Select(k => (k.Seizoen, k.Aflevering, k.MessageId, k.Bestand)), Is.EqualTo(new (int?, int?, string, string?)[]
                { (2, 1, "los@s", null), (2, 2, "pak@s", "Testshow.S02E02.mkv") }));
            Assert.That(bron.Aanroepen, Is.EqualTo(1), "alleen de NZB zelf");
            Assert.That(Directory.Exists(Path.Combine(map, "nzb")), Is.False, "de NZB hoeft niet te blijven staan");
        });

        // Verlopen spots nemen hun bestandslijst mee.
        Assert.That(await index.VerwijderOuderDanAsync(DateTimeOffset.UtcNow.AddDays(1)), Is.EqualTo(3));
        Assert.That(index.Keuze([keuze[1] with { Aflevering = null, Bestand = null }]), Is.Empty);
    }

    [Test]
    public async Task KapotPakket_DanHetVolgende_EnStoringStoptDeRonde()
    {
        using var index = new SpotIndex(map);
        var bron = new Bron();
        await index.BewaarAsync("free.pt", 9, [Kop("weg@s", "Testshow S01 1080p", 1), Kop("goed@s", "Testshow S01 720p", 5)], []);
        await ZetNzbAsync(index, bron, "weg@s", "x");
        await ZetNzbAsync(index, bron, "goed@s", "Testshow.S01E01.mkv");
        bron.Artikelen.Remove("nzb-weg@s");
        var lezer = Lezer(index, bron);
        await lezer.LeesAsync(index.PakkettenTeLezen(), default);
        Assert.That(index.PakkettenTeLezen().Select(p => p.MessageId), Is.EqualTo(new[] { "goed@s" }));

        // Een beschadigd pakket houdt de rest niet op en is daarna niet meteen weer aan de beurt.
        await index.BewaarAsync("free.pt", 12, [Kop("stuk@s", "Kapotshow S01 1080p", 0), Kop("na@s", "Nashow S01 1080p", 1)], []);
        await ZetNzbAsync(index, bron, "stuk@s", "serie.part1.rar", "serie.part2.rar");
        bron.Artikelen["stuk@s0"] = "=ybegin line=128 size=5 name=x\r\nstuk"u8.ToArray();
        await ZetNzbAsync(index, bron, "na@s", "Nashow.S01E01.mkv");
        await lezer.LeesAsync(index.PakkettenTeLezen().Where(p => p.MessageId != "goed@s"), default);
        Assert.That(index.PakkettenTeLezen().Select(p => p.MessageId), Is.EqualTo(new[] { "goed@s" }));
        Assert.That(index.Keuze(index.Afleveringen("nashow")), Has.Count.EqualTo(1));

        // Ook een leeg artikel of een NZB zonder begin hoort bij dat ene pakket; de ronde loopt door.
        await index.BewaarAsync("free.pt", 14, [Kop("leeg@s", "Leegshow S01 1080p", 0), Kop("kop@s", "Kopshow S01 1080p", 0)], []);
        await ZetNzbAsync(index, bron, "leeg@s", "serie.part1.rar");
        bron.Artikelen["leeg@s0"] = "=ybegin line=128 size=5 name=x\r\n=yend size=5\r\n"u8.ToArray();
        await ZetNzbAsync(index, bron, "kop@s", "serie.part1.rar");
        bron.Artikelen["kop@s0"] = "=ybegin line=128 size=0 name=x\r\n=yend size=0\r\n"u8.ToArray();
        Assert.DoesNotThrowAsync(() => lezer.LeesAsync(index.PakkettenTeLezen().Where(p => p.MessageId != "goed@s"), default));
        Assert.That(index.PakkettenTeLezen().Select(p => p.MessageId), Is.EqualTo(new[] { "goed@s" }));

        bron.Kapot = true;
        Assert.ThrowsAsync<NntpFout>(() => lezer.LeesAsync(index.PakkettenTeLezen(), default));
        Assert.That(index.Keuze(index.Afleveringen("testshow")), Is.Empty);
    }

    [Test]
    public async Task Catalogus_KeuzeAlleenOpVerzoek()
    {
        using (var index = new SpotIndex(map))
        {
            await index.BewaarAsync("free.pt", 9, [Kop("pak@s", "Testshow S02 1080p", 2), Kop("4k@s", "Testshow S02 2160p", 3)], []);
            await index.ZetPakketAsync("pak@s", ["Testshow.S02E01.mkv", "Testshow.S02E02.mkv"]);
        }
        await using var fabriek = new WebApplicationFactory<Program>().WithWebHostBuilder(b => { b.UseSetting("Data", map); b.UseSetting("SpotSyncMinuten", "0"); });
        using var client = fabriek.CreateClient();
        async Task<List<AfleveringSpot>> Haal(string extra)
        {
            using var zip = new ZipArchive(new MemoryStream(await client.GetByteArrayAsync("/api/spots/catalogus.zip?soort=series&pagina=1&aantal=500" + extra)));
            using var json = zip.GetEntry("catalogus.json")!.Open();
            return JsonSerializer.Deserialize(json, CatalogusJson.Default.CatalogusBlok)!.Titels.Single().Afleveringen!;
        }
        var oud = await Haal("");
        var nieuw = await Haal("&keuze=true");
        var los = await client.GetFromJsonAsync("/api/spots/series/afleveringen?sleutel=testshow&keuze=true", SerieJson.Default.ListAfleveringSpot);
        Assert.Multiple(() =>
        {
            Assert.That(oud.Select(a => (a.MessageId, a.Aflevering, a.Bestand)), Is.EqualTo(new (string, int?, string?)[] { ("pak@s", null, null), ("4k@s", null, null) }));
            Assert.That(nieuw.Select(a => (a.Aflevering, a.Bestand)), Is.EqualTo(new (int?, string?)[] { (1, "Testshow.S02E01.mkv"), (2, "Testshow.S02E02.mkv") }));
            Assert.That(los, Is.EqualTo(nieuw));
        });
        // Zonder newsserver doet de taak niets.
        Assert.That(await fabriek.Services.GetServices<IAchtergrondTaak>().Single(t => t.Id == "pakketten").RondeAsync(true, default), Is.Zero);
    }

    [Test]
    public async Task Taak_MaaktMeteenPlaatsAlsIemandGaatKijken()
    {
        using var stil = new System.Net.Sockets.TcpListener(System.Net.IPAddress.Loopback, 0);      // neemt op maar zegt niets
        stil.Start();
        new InstellingenOpslag(map).Bewaar(new Instellingen(new VerbindingInstellingen("127.0.0.1", ((System.Net.IPEndPoint)stil.LocalEndpoint).Port, Ssl: false, MaxVerbindingen: 2, SyncVerbindingen: 1)), new Geheimen());
        using (var index = new SpotIndex(map)) await index.BewaarAsync("free.pt", 9, [Kop("pak@s", "Testshow S02 1080p", 2)], []);
        await using var fabriek = new WebApplicationFactory<Program>().WithWebHostBuilder(b => { b.UseSetting("Data", map); b.UseSetting("SpotSyncMinuten", "0"); });
        var taak = fabriek.Services.GetServices<IAchtergrondTaak>().Single(t => t.Id == "pakketten");
        var streams = fabriek.Services.GetRequiredService<ActieveStreams>();

        var ronde = taak.RondeAsync(false, default);
        await Task.Delay(300);
        Assert.That(ronde.IsCompleted, Is.False, "hoort op de newsserver te wachten");
        streams.ProbeerStarten();
        Assert.That(await ronde.WaitAsync(TimeSpan.FromSeconds(4)), Is.Zero);
        Assert.That(await taak.RondeAsync(false, default), Is.Zero, "en begint niet opnieuw zolang er gekeken wordt");
        Assert.That(fabriek.Services.GetRequiredService<SpotIndex>().PakkettenTeLezen(), Has.Count.EqualTo(1), "het pakket blijft aan de beurt");
    }
}
