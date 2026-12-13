using System.Diagnostics;

namespace NZBstreamer.Core.Streamen;

/// <summary>Een H.264-encoder op de GPU. <paramref name="Voor"/> staat vóór -i, <paramref name="Na"/> erna.</summary>
public sealed record GpuEncoder(string Naam, IReadOnlyList<string> Voor, IReadOnlyList<string> Na);

/// <summary>
/// Beslist of het beeld voor de browser omgezet moet worden (bijv. HEVC of 10-bit H.264) en welke GPU-encoder
/// dat op deze machine kan. Zonder werkende GPU wordt het beeld gekopieerd, zoals altijd.
/// </summary>
public static class Videocodering
{
    /// <summary>Uitvoer van ffprobe als "codec,pixelformaat".</summary>
    public static bool BrowserKan(string probe)
    {
        var d = probe.Trim().Split(',', StringSplitOptions.TrimEntries);
        return d[0] switch
        {
            "" => true,   // onbekend: niet gokken, gewoon kopiëren
            "h264" => d.Length < 2 || d[1] is "yuv420p" or "yuvj420p",
            "vp8" or "vp9" or "av1" => true,
            _ => false,
        };
    }

    public static IEnumerable<GpuEncoder> Kandidaten(bool windows, IEnumerable<string> renderApparaten)
    {
        yield return new("h264_nvenc", ["-hwaccel", "auto"], ["-c:v", "h264_nvenc", "-preset", "p4", "-rc", "vbr", "-cq", "23", "-b:v", "0", "-pix_fmt", "yuv420p"]);
        yield return new("h264_qsv", ["-hwaccel", "auto"], ["-c:v", "h264_qsv", "-global_quality", "23", "-pix_fmt", "nv12"]);
        if (windows) yield return new("h264_amf", ["-hwaccel", "auto"], ["-c:v", "h264_amf", "-rc", "cqp", "-qp_i", "23", "-qp_p", "23", "-pix_fmt", "yuv420p"]);
        foreach (var apparaat in renderApparaten)
            yield return new("h264_vaapi", ["-hwaccel", "auto", "-vaapi_device", apparaat], ["-vf", "format=nv12,hwupload", "-c:v", "h264_vaapi", "-qp", "23"]);
    }

    /// <summary>De eerste encoder die echt een paar beelden kan coderen.</summary>
    public static async Task<GpuEncoder?> ZoekAsync(string ffmpeg)
    {
        var apparaten = Directory.Exists("/dev/dri") ? Directory.GetFiles("/dev/dri", "renderD*") : [];
        foreach (var k in Kandidaten(OperatingSystem.IsWindows(), apparaten))
        {
            List<string> a = ["-hide_banner", "-loglevel", "error", "-nostdin", .. k.Voor.SkipWhile(x => x is "-hwaccel" or "auto"),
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
