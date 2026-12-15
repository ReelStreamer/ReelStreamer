using System.Diagnostics;
using MonoTorrent;
using MonoTorrent.Client;

sealed partial class TorrentEngine
{
    public async Task<TorrentInfo> VoegToeAsync(string link, CancellationToken ct)
    {
        var (manager, _) = await LaadManagerAsync(link, ct);
        return Info(manager);
    }

    public async Task<TorrentProef> ControleerAsync(string link, CancellationToken ct)
    {
        var (manager, nieuw) = await LaadManagerAsync(link, ct);
        try
        {
            var peers = (await manager.GetPeersAsync()).Count;
            var bestand = manager.Files.FirstOrDefault(f => f.Length > 0 && Type(f.Path).StartsWith("video/", StringComparison.Ordinal));
            if (bestand is null) return new(false, null, peers, 0, 0, 0, "Geen videobestand gevonden.");
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(15));
            await using var stream = await manager.StreamProvider!.CreateStreamAsync(bestand, prebuffer: false, timeout.Token);
            var buffer = new byte[(int)Math.Min(64 * 1024, bestand.Length)];
            var timer = Stopwatch.StartNew();
            var gelezen = await stream.ReadAsync(buffer, timeout.Token);
            timer.Stop();
            peers = (await manager.GetPeersAsync()).Count;
            var snelheid = timer.ElapsedMilliseconds > 0 ? (int)Math.Min(int.MaxValue, gelezen * 1000L / timer.ElapsedMilliseconds) : gelezen * 1000;
            return new(gelezen > 0, bestand.Path, peers, gelezen, (int)timer.ElapsedMilliseconds, snelheid,
                gelezen > 0 ? "Videodata is daadwerkelijk gelezen." : "Er kwam geen videodata binnen.");
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            return new(false, null, (await manager.GetPeersAsync()).Count, 0, 15000, 0, "Geen streamdata binnen 15 seconden.");
        }
        finally
        {
            if (nieuw) await StopAsync(manager.InfoHashes.V1OrV2.ToHex());
        }
    }

    private async Task<(TorrentManager Manager, bool Nieuw)> LaadManagerAsync(string link, CancellationToken ct)
    {
        (Torrent? torrent, MagnetLink? magnet) = link.StartsWith("magnet:", StringComparison.OrdinalIgnoreCase)
            ? (null, MagnetLink.Parse(link)) : await bron.LaadAsync(new Uri(link), ct);
        var hash = magnet?.InfoHashes.V1OrV2.ToHex() ?? torrent!.InfoHashes.V1OrV2.ToHex();
        if (torrents.TryGetValue(hash, out var bestaand)) return (bestaand, false);
        var manager = magnet is not null ? await engine.AddStreamingAsync(magnet, downloadMap) : await engine.AddStreamingAsync(torrent!, downloadMap);
        if (!torrents.TryAdd(hash, manager))
        {
            await engine.RemoveAsync(manager, RemoveMode.KeepAllData);
            return (torrents[hash], false);
        }
        try
        {
            await manager.StartAsync();
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromSeconds(metadataTimeout));
            await manager.WaitForMetadataAsync(timeout.Token);
            return (manager, true);
        }
        catch
        {
            torrents.TryRemove(hash, out _);
            await manager.StopAsync();
            await engine.RemoveAsync(manager, RemoveMode.KeepAllData);
            throw;
        }
    }
}
