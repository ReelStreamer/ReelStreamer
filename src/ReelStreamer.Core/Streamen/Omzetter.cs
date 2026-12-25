using System.Diagnostics;
using System.Globalization;
using ReelStreamer.Core.Downloaden;

namespace ReelStreamer.Core.Streamen;

/// <summary>
    /// Zet tijdens het kijken om naar fragmented MP4 voor de browser: geluid naar AAC stereo, video gekopieerd als de
    /// browser die aankan en anders op de GPU omgezet naar H.264. HDR wordt daarbij naar SDR getonemapt.
    /// Bron is een URL (dan kan ffmpeg zelf zoeken met Range) of een stream via stdin.
/// </summary>
public sealed class Omzetter(string ffmpeg)
{
    public static Omzetter? Zoek() => Programma.Zoek(["ffmpeg"], []) is { } p ? new Omzetter(p) : null;

    private readonly Lazy<Task<GpuEncoder?>> gpu = new(() => Videocodering.ZoekAsync(ffmpeg));

    /// <summary>
    /// De encoder voor deze bron, of null om het beeld te kopiëren. Alleen met een URL (stdin is niet vooraf te lezen).
    /// Volgorde (5.16): boven de bitrate-limiet (+10% marge) altijd omzetten om de bitrate te begrenzen; anders
    /// alleen omzetten als de browser de broncodec niet aankan. Zowel voor de limiet als voor compatibiliteit
    /// geldt: eerst een GPU-encoder proberen, anders de CPU.
    /// </summary>
    /// <param name="maxBitrateKbps">0 = geen limiet.</param>
    private async Task<(VideoBron Bron, GpuEncoder? Encoder, bool BitrateBeperkt, bool AudioKopieren)> EncoderVoorAsync(string? url, IReadOnlyDictionary<string, string> headers, int maxBitrateKbps)
    {
        if (url is null || IngebouwdeOndertitels.ZoekProbe() is not { } probe) return (new("onbekend", "onbekend", "onbekend"), null, false, false);
        List<string> a = ["-v", "error"];
        if (headers.Count > 0) a.AddRange(["-headers", KopRegels(headers)]);
        a.AddRange(["-select_streams", "v:0", "-show_entries", "stream=codec_name,pix_fmt,color_transfer,bit_rate", "-of", "csv=p=0", url]);
        var (code, uit) = await Videocodering.DraaiAsync(probe, a, TimeSpan.FromSeconds(60)).ConfigureAwait(false);
        if (code != 0) return (new("onbekend", "onbekend", "onbekend"), null, false, false);
        var bron = Videocodering.LeesBron(uit);
        var audioKopieren = await AudioIsAacAsync(probe, url, headers).ConfigureAwait(false);
        if (bron.BovenLimiet(maxBitrateKbps))
            return (bron, await gpu.Value.ConfigureAwait(false) ?? Videocodering.Software(bron) ?? Videocodering.CpuFallback, true, audioKopieren);
        if (Videocodering.BrowserKan(bron)) return (bron, null, false, audioKopieren);
        return (bron, await gpu.Value.ConfigureAwait(false) ?? Videocodering.Software(bron) ?? Videocodering.CpuFallback, false, audioKopieren);
    }

    /// <summary>Audio zonder opnieuw te coderen doorgeven als het eerste spoor al AAC is (zoals Jellyfin's stream-copy).</summary>
    private static async Task<bool> AudioIsAacAsync(string probe, string url, IReadOnlyDictionary<string, string> headers)
    {
        List<string> a = ["-v", "error"];
        if (headers.Count > 0) a.AddRange(["-headers", KopRegels(headers)]);
        a.AddRange(["-select_streams", "a:0", "-show_entries", "stream=codec_name", "-of", "csv=p=0", url]);
        var (code, uit) = await Videocodering.DraaiAsync(probe, a, TimeSpan.FromSeconds(60)).ConfigureAwait(false);
        return code == 0 && uit.Trim() == "aac";
    }

    private static string KopRegels(IReadOnlyDictionary<string, string> headers) => string.Concat(headers.Select(h => $"{h.Key}: {h.Value}\r\n"));

    /// <param name="url">Bron als http-URL; null = <paramref name="invoer"/> via stdin.</param>
    /// <param name="start">Beginpositie in seconden (doorspoelen = opnieuw aanvragen met start).</param>
    /// <param name="maxBitrateKbps">Maximale videobitrate in kbit/s; 0 = geen limiet (5.16, "max MB/s per client").</param>
    public async Task ZetOmAsync(string? url, Stream? invoer, double start, IReadOnlyDictionary<string, string> headers, Stream uitvoer, Action<string>? log, CancellationToken ct, int maxBitrateKbps = 0)
    {
        var psi = new ProcessStartInfo(ffmpeg) { RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = url is null, UseShellExecute = false, CreateNoWindow = true };
        var (bron, encoder, bitrateBeperkt, audioKopieren) = await EncoderVoorAsync(url, headers, maxBitrateKbps).ConfigureAwait(false);
        log?.Invoke(Videocodering.Logregel(bron, encoder) + (bitrateBeperkt ? $", bron {bron.BitrateKbps} kbit/s > max {maxBitrateKbps} kbit/s" : "") + (audioKopieren ? ", audio kopiëren" : ""));
        foreach (var a in Argumenten(url, start, headers, encoder, encoder is not null && bron.IsHdr, bitrateBeperkt ? maxBitrateKbps : 0, audioKopieren)) psi.ArgumentList.Add(a);
        using var p = Process.Start(psi) ?? throw new IOException("Kan ffmpeg niet starten.");
        _ = p.StandardError.BaseStream.CopyToAsync(Stream.Null, CancellationToken.None);   // leeg houden, anders blokkeert ffmpeg
        try
        {
            var invoeren = url is null && invoer is not null
                ? Task.Run(async () => { try { await invoer.CopyToAsync(p.StandardInput.BaseStream, ct).ConfigureAwait(false); } catch (IOException) { } finally { try { p.StandardInput.Close(); } catch { } } }, CancellationToken.None)
                : Task.CompletedTask;
            await p.StandardOutput.BaseStream.CopyToAsync(uitvoer, ct).ConfigureAwait(false);
            await invoeren.ConfigureAwait(false);
            await p.WaitForExitAsync(ct).ConfigureAwait(false);
        }
        finally
        {
            if (!p.HasExited) try { p.Kill(entireProcessTree: true); } catch (InvalidOperationException) { }
        }
    }

    internal static List<string> Argumenten(string? url, double start, IReadOnlyDictionary<string, string> headers, GpuEncoder? encoder = null, bool hdr = false, int maxBitrateKbps = 0, bool audioKopieren = false)
    {
        List<string> a = ["-hide_banner", "-loglevel", "error", "-nostdin"];
        if (url is null) a.Remove("-nostdin");
        if (start > 0) a.AddRange(["-ss", start.ToString("0.###", CultureInfo.InvariantCulture)]);
        if (url is not null && headers.Count > 0) a.AddRange(["-headers", KopRegels(headers)]);
        if (encoder is not null) a.AddRange(encoder.Voor);
        // Alle audiosporen (talen) mee, niet alleen de eerste; geen -ac zodat 5.1 niet naar stereo wordt gedownmixt.
        a.AddRange(["-i", url ?? "pipe:0", "-map", "0:v:0", "-map", "0:a?", "-sn", "-dn"]);
        var filter = Videocodering.Filter(encoder, hdr);
        if (filter.Length > 0) a.AddRange(["-vf", filter]);
        // Elke 48 beelden een sleutelbeeld, zodat de browser snel fragmenten krijgt.
        a.AddRange(encoder is null ? ["-c:v", "copy"] : [.. encoder.Na, "-g", "48"]);
        if (encoder is not null && maxBitrateKbps > 0) a.AddRange(Videocodering.BitrateArgumenten(maxBitrateKbps));
        // Kopiëren zonder kwaliteitsverlies als het bronspoor al AAC is (zoals Jellyfin's audio-stream-copy).
        a.AddRange(audioKopieren ? ["-c:a", "copy"] : ["-c:a", "aac", "-b:a", "192k"]);
        a.AddRange(["-movflags", "frag_keyframe+empty_moov+default_base_moof", "-f", "mp4", "pipe:1"]);
        return a;
    }
}
