using System.Diagnostics;
using System.Net;
using System.Net.Http.Json;
using System.Security.Cryptography;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;

namespace ReelStreamer.Tests;

public sealed class TorrReelStreamerTests
{
    [Test]
    public async Task Toevoegen_LeestTorrentEnGeeftNetteFouten()
    {
        byte[] infoBytes = [.."d6:lengthi1e4:name8:test.mp412:piece lengthi16384e6:pieces20:"u8, ..new byte[20], (byte)'e'];
        byte[] torrent = [.."d4:info"u8, ..infoBytes, (byte)'e'];
        var magnet = "magnet:?xt=urn:btih:" + Convert.ToHexString(SHA1.HashData(infoBytes));
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseUrls("http://127.0.0.1:0");
        await using var bron = builder.Build();
        bron.MapGet("/geldig", () => Results.Bytes(torrent, "application/x-bittorrent"));
        bron.MapGet("/ongeldig", () => Results.Text("<html>Geen torrent</html>"));
        bron.MapGet("/doorsturen", () => Results.Redirect("/geldig"));
        bron.MapGet("/magnet", () => Results.Redirect(magnet, permanent: true));
        bron.MapGet("/ongeldige-magnet", () => Results.Redirect("magnet:?dn=test", permanent: true));
        bron.MapGet("/api/kern/instellingen", () => Results.Json(new { torrentBronnen = bron.Urls.Single() }));
        await bron.StartAsync();
        var bronUrl = bron.Urls.Single();

        var root = new DirectoryInfo(AppContext.BaseDirectory);
        while (!File.Exists(Path.Combine(root.FullName, "ReelStreamer.slnx")))
            root = root.Parent ?? throw new DirectoryNotFoundException("ReelStreamer.slnx");
        var configuratie = new DirectoryInfo(AppContext.BaseDirectory).Parent!.Name;
        var dll = Path.Combine(root.FullName, "src", "Plugins", "TorrReelStreamer", "bin", configuratie, "net10.0", "torr-reelstreamer.dll");
        var data = Directory.CreateTempSubdirectory("torrreelstreamer-");
        var startInfo = new ProcessStartInfo("dotnet")
        {
            UseShellExecute = false,
            RedirectStandardOutput = true,
            ArgumentList = { dll },
        };
        startInfo.Environment["REELSTREAMER_POORT"] = "0";
        startInfo.Environment["Logging__LogLevel__Microsoft.Hosting.Lifetime"] = "Information";
        startInfo.Environment["REELSTREAMER_DATA"] = data.FullName;
        startInfo.Environment["REELSTREAMER_URL"] = bronUrl;
        startInfo.Environment["REELSTREAMER_TOKEN"] = "test-token";
        using var plugin = Process.Start(startInfo)!;
        Task<string>? uitvoer = null;
        try
        {
            using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(30));
            const string luisteren = "Now listening on: ";
            Uri? adres = null;
            while (await plugin.StandardOutput.ReadLineAsync(timeout.Token) is { } regel)
            {
                var begin = regel.IndexOf(luisteren, StringComparison.Ordinal);
                if (begin < 0) continue;
                adres = new Uri(regel[(begin + luisteren.Length)..]);
                break;
            }
            Assert.That(adres, Is.Not.Null, "De torrentplugin is niet gestart.");
            uitvoer = plugin.StandardOutput.ReadToEndAsync();
            using var client = new HttpClient { BaseAddress = adres, Timeout = TimeSpan.FromSeconds(10) };

            using var geldig = await client.PostAsJsonAsync("/toevoegen", new { link = bronUrl + "/geldig" });
            geldig.EnsureSuccessStatusCode();
            using var info = JsonDocument.Parse(await geldig.Content.ReadAsStringAsync());
            Assert.That(info.RootElement.GetProperty("bestanden")[0].GetProperty("naam").GetString(), Is.EqualTo("test.mp4"));

            using var magnetRedirect = await client.PostAsJsonAsync("/toevoegen", new { link = bronUrl + "/magnet" });
            magnetRedirect.EnsureSuccessStatusCode();
            Assert.That(await magnetRedirect.Content.ReadAsStringAsync(), Is.EqualTo(info.RootElement.GetRawText()));

            using var ongeldig = await client.PostAsJsonAsync("/toevoegen", new { link = bronUrl + "/ongeldig" });
            using var ongeldigeMagnet = await client.PostAsJsonAsync("/toevoegen", new { link = bronUrl + "/ongeldige-magnet" });
            using var ontbreekt = await client.PostAsJsonAsync("/toevoegen", new { link = bronUrl + "/ontbreekt" });
            using var redirect = await client.PostAsJsonAsync("/toevoegen", new { link = bronUrl + "/doorsturen" });
            using var onbekendeBron = await client.PostAsJsonAsync("/toevoegen", new { link = $"http://localhost:{new Uri(bronUrl).Port}/geldig" });
            Assert.Multiple(() =>
            {
                Assert.That(ongeldig.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
                Assert.That(ongeldigeMagnet.StatusCode, Is.EqualTo(HttpStatusCode.BadRequest));
                Assert.That(ontbreekt.StatusCode, Is.EqualTo(HttpStatusCode.BadGateway));
                Assert.That(redirect.StatusCode, Is.EqualTo(HttpStatusCode.BadGateway));
                Assert.That(onbekendeBron.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden));
            });
        }
        finally
        {
            if (!plugin.HasExited) plugin.Kill(entireProcessTree: true);
            await plugin.WaitForExitAsync();
            if (uitvoer is not null) await uitvoer;
            data.Delete(recursive: true);
        }
    }
}
