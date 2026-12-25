using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc.Testing;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Instellingen;

namespace ReelStreamer.Tests;

/// <summary>/api/stream/{id}/live: de film via HTTP terwijl hij nog binnenkomt.</summary>
public sealed class LiveAfspelenTests
{
    private string map = "";
    private NepNewsserver server = null!;
    private WebApplicationFactory<Program> fabriek = null!;
    private HttpClient client = null!;

    [SetUp]
    public void Begin()
    {
        if (Unrar.Zoek() is null) Assert.Ignore("unrar staat niet op deze computer.");
        map = Path.Combine(Path.GetTempPath(), "nzbs-live-" + Guid.NewGuid().ToString("N"));
        server = new NepNewsserver();
        new InstellingenOpslag(map).Bewaar(new Instellingen(new VerbindingInstellingen("127.0.0.1", server.Poort, Ssl: false, MaxVerbindingen: 4, SyncVerbindingen: 1), Snelheid: new SnelheidInstellingen(MaxDownload: 0.1)), new Geheimen());
        fabriek = new WebApplicationFactory<Program>().WithWebHostBuilder(b => b.UseSetting("Data", map));
        client = fabriek.CreateClient();
    }

    [TearDown]
    public async Task Einde()
    {
        if (map.Length == 0) return;
        client.Dispose();
        await fabriek.DisposeAsync();
        await server.DisposeAsync();
        if (Directory.Exists(map)) Directory.Delete(map, recursive: true);
    }

    private async Task<string> UploadAsync(int deel)
    {
        var sb = new StringBuilder("""<?xml version="1.0"?><nzb xmlns="http://www.newzbin.com/DTD/2003/nzb"><head><meta type="password">geheim</meta></head>""");
        foreach (var pad in Directory.GetFiles(Path.Combine(TestContext.CurrentContext.TestDirectory, "..", "..", "..", "testdata", "rar"), "mee.part*.rar").Order(StringComparer.Ordinal))
        {
            var (naam, data) = (Path.GetFileName(pad), await File.ReadAllBytesAsync(pad));
            sb.Append($"""<file poster="p" date="1700000000" subject="&quot;{naam}&quot; yEnc"><groups><group>a.b.test</group></groups><segments>""");
            for (int nr = 1, begin = 0; begin < data.Length; nr++, begin += deel)
            {
                var stuk = data.AsSpan(begin, Math.Min(deel, data.Length - begin)).ToArray();
                server.Artikelen[$"{naam}.{nr}@t"] = YencDecoderTests.Encodeer(stuk, naam, nr, begin + 1, data.Length);
                sb.Append($"""<segment bytes="{stuk.Length}" number="{nr}">{naam}.{nr}@t</segment>""");
            }
            sb.Append("</segments></file>");
        }
        using var r = await client.PostAsync("/api/nzb", new StringContent(sb.Append("</nzb>").ToString()));
        return (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetString()!;
    }

    private async Task<HttpResponseMessage> LiveAsync(string id, long van, long? tot = null)
    {
        using var v = new HttpRequestMessage(HttpMethod.Get, $"/api/stream/{id}/live");
        v.Headers.Range = new RangeHeaderValue(van, tot);
        return await client.SendAsync(v, HttpCompletionOption.ResponseHeadersRead);
    }

    [Test, CancelAfter(60000)]
    public async Task SpeeltTijdensHetDownloadenEnDaarnaHetGewoneBestand()
    {
        var id = await UploadAsync(3000);
        using (var geen = await LiveAsync(id, 0)) Assert.That(geen.StatusCode, Is.EqualTo(HttpStatusCode.NotFound), "nog niet begonnen");
        (await client.PostAsync($"/api/download/{id}?alles=true", null)).Dispose();

        JsonElement stand = default;
        for (var i = 0; i < 600; i++)
        {
            stand = await client.GetFromJsonAsync<JsonElement>($"/api/download/{id}");
            if (stand.GetProperty("speelbaar").GetBoolean() || stand.GetProperty("fase").GetString() is "klaar" or "fout") break;
            await Task.Delay(20);
        }
        Assert.That(stand.GetProperty("speelbaar").GetBoolean(), Is.True, stand.ToString());

        using var antwoord = await LiveAsync(id, 0);
        Assert.That(antwoord.StatusCode, Is.EqualTo(HttpStatusCode.PartialContent));
        Assert.That(antwoord.Content.Headers.ContentRange!.Length, Is.EqualTo(12_030_000), "de speler kent meteen de volle lengte");
        var alles = await antwoord.Content.ReadAsByteArrayAsync();
        Assert.That(alles, Has.Length.EqualTo(12_030_000));

        for (var i = 0; i < 600 && stand.GetProperty("fase").GetString() is not ("klaar" or "fout"); i++)
        {
            await Task.Delay(20);
            stand = await client.GetFromJsonAsync<JsonElement>($"/api/download/{id}");
        }
        Assert.That(stand.GetProperty("fase").GetString(), Is.EqualTo("klaar"), stand.ToString());
        using var daarna = await LiveAsync(id, 12_000_000, 12_000_009);
        Assert.That(await daarna.Content.ReadAsByteArrayAsync(), Is.EqualTo(alles[12_000_000..12_000_010]), "zelfde adres, nu het gewone bestand");
    }
}
