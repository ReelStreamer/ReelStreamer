using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Tests;

public sealed class StreamVerkeerTests
{
    private sealed class VasteBron : IArtikelBron
    {
        public Task<byte[]> HaalBodyAsync(string messageId, CancellationToken ct = default) => Task.FromResult(new byte[100]);
    }

    [Test]
    public async Task TeltPerTitelApart_EnAlleenWatWordtAfgespeeld()
    {
        var v = new StreamVerkeer();
        using var a = v.Open("a"); using var b = v.Open("b");
        await v.Meet("a", new VasteBron()).HaalBodyAsync("x");
        await v.Meet("download", new VasteBron()).HaalBodyAsync("x");
        v.Verzonden("a", 7); v.Verzonden("b", 9);
        Assert.That(v.Lees().Select(s => (s.Id, s.Ontvangen, s.Verzonden)), Is.EqualTo(new[] { ("a", 100L, 7L), ("b", 0L, 9L) }));
    }

    [Test]
    public void BlijftTussenAanvragenStaan_EnVerdwijntNaAfloop()
    {
        long nu = 0;
        var v = new StreamVerkeer(() => nu);
        var open = v.Open("a"); v.Verzonden("a", 1);
        nu = 10 * StreamVerkeer.NaloopMs;
        Assert.That(v.Lees(), Has.Count.EqualTo(1), "gepauzeerd met open verbinding");
        open.Dispose(); open.Dispose();
        nu += StreamVerkeer.NaloopMs;
        Assert.That(v.Lees(), Has.Count.EqualTo(1));
        nu++;
        Assert.That(v.Lees(), Is.Empty);
    }

    [Test]
    public async Task EchteStream_StaatInDeLijstMetDownloadEnUpload()
    {
        var map = Path.Combine(Path.GetTempPath(), "nzbs-verkeer-" + Guid.NewGuid().ToString("N"));
        await using var server = new NepNewsserver();
        new InstellingenOpslag(map).Bewaar(new Instellingen(new VerbindingInstellingen("127.0.0.1", server.Poort, Ssl: false, MaxVerbindingen: 4, SyncVerbindingen: 1)), new Geheimen());
        var film = new byte[300_000]; new Random(5).NextBytes(film);
        var nzb = new StringBuilder("""<?xml version="1.0"?><nzb xmlns="http://www.newzbin.com/DTD/2003/nzb"><file poster="p" date="1700000000" subject="&quot;film.mkv&quot; yEnc"><groups><group>a.b.test</group></groups><segments>""");
        for (int nr = 1, begin = 0; begin < film.Length; nr++, begin += 50_000)
        {
            server.Artikelen[$"{nr}@t"] = YencDecoderTests.Encodeer(film.AsSpan(begin, 50_000).ToArray(), "film.mkv", nr, begin + 1, film.Length);
            nzb.Append($"""<segment bytes="50000" number="{nr}">{nr}@t</segment>""");
        }
        nzb.Append("</segments></file></nzb>");
        await using (var fabriek = new WebApplicationFactory<Program>().WithWebHostBuilder(b => b.UseSetting("Data", map)))
        {
            using var client = fabriek.CreateClient();
            using var r = await client.PostAsync("/api/nzb", new StringContent(nzb.ToString(), Encoding.UTF8, "application/x-nzb"));
            var id = (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
            Assert.That((await client.GetFromJsonAsync<JsonElement>("/api/verbruik/streams")).GetProperty("streams").GetArrayLength(), Is.Zero);

            Assert.That(await client.GetByteArrayAsync($"/api/stream/{id}"), Is.EqualTo(film));

            var s = (await client.GetFromJsonAsync<JsonElement>("/api/verbruik/streams")).GetProperty("streams").EnumerateArray().Single();
            Assert.That(s.GetProperty("id").GetString(), Is.EqualTo(id));
            Assert.That(s.GetProperty("verzonden").GetInt64(), Is.EqualTo(film.Length));
            Assert.That(s.GetProperty("ontvangen").GetInt64(), Is.InRange(film.Length, film.Length * 1.1));
        }
        Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
        Directory.Delete(map, recursive: true);
    }
}
