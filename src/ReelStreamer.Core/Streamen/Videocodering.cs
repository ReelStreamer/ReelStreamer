using System.Diagnostics;

namespace ReelStreamer.Core.Streamen;

/// <summary>Een H.264-encoder op de GPU. <paramref name="Voor"/> staat vóór -i, <paramref name="Na"/> erna.</summary>
public sealed record GpuEncoder(string Naam, IReadOnlyList<string> Voor, IReadOnlyList<string> Na);

public sealed record VideoBron(string Codec, string PixelFormaat, string KleurOverdracht, long? BitrateKbps = null)
{
    public bool IsHdr => KleurOverdracht is "smpte2084" or "arib-std-b67";

    /// <summary>De bron zit boven de limiet (met 10% marge, zodat een net iets hogere bitrate niet meteen omgezet wordt).</summary>
    public bool BovenLimiet(int maxBitrateKbps) => maxBitrateKbps > 0 && BitrateKbps is { } b && b > maxBitrateKbps * 1.1;
}

/// <summary>
/// Beslist of het beeld voor de browser omgezet moet worden (bijv. HEVC of 10-bit H.264) en welke GPU-encoder
/// dat op deze machine kan. Zonder werkende GPU wordt het beeld gekopieerd, zoals altijd.
/// </summary>
public static class Videocodering
{
    /// <summary>Uitvoer van ffprobe als "codec,pixelformaat,kleurtransfer,bitrate(bit/s)".</summary>
    public static VideoBron LeesBron(string probe)
    {
        var d = probe.Trim().Split(',', StringSplitOptions.TrimEntries);
        static string Waarde(string[] delen, int index) => delen.Length > index && delen[index] is not ("" or "N/A") ? delen[index] : "onbekend";
        long? bitrateKbps = d.Length > 3 && long.TryParse(d[3], out var bps) ? bps / 1000 : null;
        return new VideoBron(Waarde(d, 0), Waarde(d, 1), Waarde(d, 2), bitrateKbps);
    }

    public static bool BrowserKan(string probe) => BrowserKan(LeesBron(probe));

    public static bool BrowserKan(VideoBron bron) => !bron.IsHdr && (bron.Codec switch
    {
        "onbekend" => true, // onbekend: niet gokken, gewoon kopiëren
        "h264" => bron.PixelFormaat is "onbekend" or "yuv420p" or "yuvj420p",
        "vp8" or "vp9" or "av1" => true,
        _ => false,
    });

    /// <summary>
    /// Zonder GPU: oude codecs die geen enkele browser speelt (Xvid, MPEG-2, WMV) op de processor omzetten. Ze zijn
    /// klein genoeg om dat tijdens het kijken te doen. HEVC en dergelijke blijven gekopieerd (te zwaar).
    /// </summary>
    public static GpuEncoder? Software(VideoBron bron)
        => bron.Codec is "mpeg4" or "mpeg2video" or "mpeg1video" or "wmv1" or "wmv2" or "wmv3" or "vc1" or "msmpeg4v2" or "msmpeg4v3"
            ? new("libx264", [], ["-c:v", "libx264", "-preset", "veryfast", "-crf", "23", "-pix_fmt", "yuv420p"])
            : null;

    /// <summary>Encoder zonder GPU en zonder oude codec: alleen nodig om een bitrate-limiet af te dwingen (5.16).</summary>
    public static readonly GpuEncoder CpuFallback = new("libx264", [], ["-c:v", "libx264", "-preset", "veryfast", "-pix_fmt", "yuv420p"]);

    /// <summary>
    /// VBR: -b:v is het gemiddelde (de instelling), -maxrate ligt 1,5x hoger zodat pieken (actie, veel beweging)
    /// nog ruimte hebben, -bufsize is het venster waarover die piek gemeten wordt (2x het gemiddelde).
    /// </summary>
    public static IReadOnlyList<string> BitrateArgumenten(int gemiddeldeKbps) =>
        ["-b:v", $"{gemiddeldeKbps}k", "-maxrate", $"{gemiddeldeKbps * 3 / 2}k", "-bufsize", $"{gemiddeldeKbps * 2}k"];

    public static string Logregel(VideoBron bron, GpuEncoder? encoder)
    {
        var gekozen = BrowserKan(bron) ? "kopiëren" : encoder?.Naam ?? "geen GPU (kopiëren)";
        return $"Video-omzetting: broncodec {bron.Codec}, pixel-formaat {bron.PixelFormaat}, kleurtransfer {bron.KleurOverdracht}, encoder {gekozen}";
    }

    /// <summary>Filtert HDR naar SDR; VAAPI krijgt na de CPU-filters een NV12-frame op de GPU.</summary>
    public static string Filter(GpuEncoder? encoder, bool hdr)
    {
        List<string> filters = [];
        if (hdr)
        {
            filters.AddRange(["zscale=transfer=linear:npl=100", "format=gbrpf32le", "tonemap=tonemap=hable:desat=0", "zscale=transfer=bt709:matrix=bt709:primaries=bt709:range=tv"]);
        }
        if (encoder?.Naam == "h264_vaapi") filters.AddRange(["format=nv12", "hwupload"]);
        else if (hdr) filters.Add("format=yuv420p");
        return string.Join(',', filters);
    }

    public static IEnumerable<GpuEncoder> Kandidaten(bool windows, IEnumerable<string> renderApparaten)
    {
        yield return new("h264_nvenc", [], ["-c:v", "h264_nvenc", "-preset", "p4", "-rc", "vbr", "-cq", "23", "-b:v", "0", "-pix_fmt", "yuv420p"]);
        yield return new("h264_qsv", [], ["-c:v", "h264_qsv", "-global_quality", "23", "-pix_fmt", "nv12"]);
        if (windows) yield return new("h264_amf", [], ["-c:v", "h264_amf", "-rc", "cqp", "-qp_i", "23", "-qp_p", "23", "-pix_fmt", "yuv420p"]);
        foreach (var apparaat in renderApparaten)
            yield return new("h264_vaapi", ["-vaapi_device", apparaat], ["-c:v", "h264_vaapi", "-qp", "23"]);
    }

    /// <summary>De eerste encoder die echt een paar beelden kan coderen.</summary>
    public static async Task<GpuEncoder?> ZoekAsync(string ffmpeg)
    {
        var apparaten = Directory.Exists("/dev/dri") ? Directory.GetFiles("/dev/dri", "renderD*") : [];
        foreach (var k in Kandidaten(OperatingSystem.IsWindows(), apparaten))
        {
            List<string> a = ["-hide_banner", "-loglevel", "error", "-nostdin", .. k.Voor,
                "-f", "lavfi", "-i", "color=black:s=256x256:r=25", "-frames:v", "5", .. k.Na, "-f", "null", "-"];
            if ((await DraaiAsync(ffmpeg, a, TimeSpan.FromSeconds(10)).ConfigureAwait(false)).Code == 0) return k;
        }
        return null;
    }

    public static async Task<(int Code, string Uitvoer)> DraaiAsync(string programma, IEnumerable<string> args, TimeSpan limiet)
    {
        var psi = new ProcessStartInfo(programma) { RedirectStandardOutput = true, RedirectStandardError = true, UseShellExecute = false, CreateNoWindow = true };
        foreach (var arg in args) psi.ArgumentList.Add(arg);
        try
        {
            using var p = Process.Start(psi);
            if (p is null) return (-1, "");
            using var tijd = new CancellationTokenSource(limiet);
            var fout = p.StandardError.ReadToEndAsync(tijd.Token);
            var uit = p.StandardOutput.ReadToEndAsync(tijd.Token);
            try { await p.WaitForExitAsync(tijd.Token).ConfigureAwait(false); await fout.ConfigureAwait(false); return (p.ExitCode, await uit.ConfigureAwait(false)); }
            catch (OperationCanceledException) { if (!p.HasExited) p.Kill(entireProcessTree: true); return (-1, ""); }
        }
        catch (System.ComponentModel.Win32Exception) { return (-1, ""); }
    }
}
