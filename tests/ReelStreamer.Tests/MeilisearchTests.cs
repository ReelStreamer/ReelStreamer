using System.Net;
using System.Net.Sockets;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging.Abstractions;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public sealed class MeilisearchTests
{
    [Test]
    public void DocumentIdsAreStableSafeAndPreserveMessageIdSeparately()
    {
        const string messageId = "<release@example.invalid>";

        var id = MeilisearchZoeker.MaakDocumentId(messageId);

        Assert.That(id, Does.Match("^[a-f0-9]{64}$"));
        Assert.That(MeilisearchZoeker.MaakDocumentId(messageId), Is.EqualTo(id));
        Assert.That(MeilisearchZoeker.MaakDocumentId("<other@example.invalid>"), Is.Not.EqualTo(id));
        Assert.That(id, Does.Not.Contain("@"));
    }

    [Test]
    public async Task MeilisearchHttpTimeoutKeepsBackgroundServiceAlive()
    {
        var map = Path.Combine(Path.GetTempPath(), "ReelStreamer-meilisearch-timeout-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(map);
        using var listener = new TcpListener(IPAddress.Loopback, 0);
        listener.Start();
        var port = ((IPEndPoint)listener.LocalEndpoint).Port;
        listener.Stop();
        var builder = WebApplication.CreateSlimBuilder();
        builder.WebHost.UseUrls($"http://127.0.0.1:{port}");
        await using var fake = builder.Build();
        fake.MapGet("/indexes/{index}/stats", async (CancellationToken ct) =>
        {
            await Task.Delay(TimeSpan.FromSeconds(3), ct);
            return Results.Ok(new { numberOfDocuments = 0 });
        });
        await fake.StartAsync();

        try
        {
            using var index = new SpotIndex(map);
            var instellingen = new InstellingenOpslag(map);
            instellingen.Bewaar(Instellingen.Standaard with
            {
                Meilisearch = new MeilisearchInstellingen(true, $"http://127.0.0.1:{port}", "reelstreamer")
            }, new Geheimen());
            using var zoeker = new MeilisearchZoeker(index, instellingen, NullLogger<MeilisearchZoeker>.Instance,
                requestTimeout: TimeSpan.FromMilliseconds(100));
            try
            {
                await zoeker.StartAsync(CancellationToken.None);
                var einde = DateTimeOffset.UtcNow.AddSeconds(3);
                while (DateTimeOffset.UtcNow < einde && !zoeker.Status().Status.Contains("Niet bereikbaar", StringComparison.Ordinal))
                    await Task.Delay(20);

                Assert.Multiple(() =>
                {
                    Assert.That(zoeker.Status().Status, Does.Contain("TaskCanceledException"));
                    Assert.That(zoeker.ExecuteTask?.IsFaulted, Is.Not.True);
                });
            }
            finally
            {
                using var timeout = new CancellationTokenSource(TimeSpan.FromSeconds(2));
                await zoeker.StopAsync(timeout.Token);
            }
        }
        finally
        {
            await fake.StopAsync();
            Directory.Delete(map, recursive: true);
        }
    }
}
