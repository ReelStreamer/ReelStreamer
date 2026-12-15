using System.Net;
using System.Text.Json;
using MonoTorrent;
using MonoTorrent.BEncoding;
using ReelStreamer.PluginSdk;

sealed class TorrentBron(Kern kern) : IDisposable
{
    private const int MaximaleTorrentGrootte = 20 * 1024 * 1024;
    private readonly HttpClient http = new(new HttpClientHandler { AllowAutoRedirect = false, UseCookies = false })
        { Timeout = Timeout.InfiniteTimeSpan };

    public async Task<bool> IsToegestaanAsync(Uri download, CancellationToken ct)
    {
        var instellingen = await kern.InstellingenAsync(ct);
        if (!instellingen.TryGetValue("torrentBronnen", out var waarde) || waarde.ValueKind != JsonValueKind.String)
            return false;
        var adressen = waarde.GetString()!.Split(';', StringSplitOptions.TrimEntries | StringSplitOptions.RemoveEmptyEntries);
        return adressen.Any(adres => Uri.TryCreate(adres, UriKind.Absolute, out var bron) &&
            Uri.Compare(download, bron, UriComponents.SchemeAndServer, UriFormat.SafeUnescaped, StringComparison.OrdinalIgnoreCase) == 0);
    }

    public async Task<(Torrent? Torrent, MagnetLink? Magnet)> LaadAsync(Uri uri, CancellationToken ct)
    {
        using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(30));
        try
        {
            using var response = await http.GetAsync(uri, HttpCompletionOption.ResponseHeadersRead, timeout.Token);
            if (response.StatusCode is HttpStatusCode.MovedPermanently or HttpStatusCode.Found or HttpStatusCode.SeeOther
                    or HttpStatusCode.TemporaryRedirect or HttpStatusCode.PermanentRedirect &&
                response.Headers.Location is { IsAbsoluteUri: true, Scheme: "magnet" } magnet)
                return (null, MagnetLink.Parse(magnet.OriginalString));

            response.EnsureSuccessStatusCode();
            if (response.Content.Headers.ContentLength > MaximaleTorrentGrootte)
                throw new InvalidDataException("Torrentbestand is te groot.");
            await using var inhoud = await response.Content.ReadAsStreamAsync(timeout.Token);
            using var buffer = new MemoryStream();
            var blok = new byte[64 * 1024];
            while (true)
            {
                var gelezen = await inhoud.ReadAsync(blok, timeout.Token);
                if (gelezen == 0) break;
                if (buffer.Length + gelezen > MaximaleTorrentGrootte)
                    throw new InvalidDataException("Torrentbestand is te groot.");
                buffer.Write(blok, 0, gelezen);
            }
            try { return (await Torrent.LoadAsync(buffer.ToArray()), null); }
            catch (Exception e) when (e is TorrentException or BEncodingException or FormatException)
            {
                throw new InvalidDataException("De URL bevat geen geldig torrentbestand.", e);
            }
        }
        catch (OperationCanceledException) when (timeout.IsCancellationRequested && !ct.IsCancellationRequested)
        {
            throw new TimeoutException("Ophalen van het torrentbestand duurde te lang.");
        }
    }

    public void Dispose() => http.Dispose();
}
