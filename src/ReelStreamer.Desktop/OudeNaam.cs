using System.Diagnostics;
using Microsoft.Win32;

namespace ReelStreamer.Desktop;

/// <summary>Zet gegevens van vóór de naamswijziging (NZBstreamer) over.</summary>
internal static class OudeNaam
{
    private const string Oud = "NZBstreamer";
    private const string RunSleutel = @"Software\Microsoft\Windows\CurrentVersion\Run";

    /// <summary>Verhuist %LOCALAPPDATA%\NZBstreamer en laat een koppeling achter, zodat opgeslagen paden blijven werken.</summary>
    public static string Datamap(string lokaleMap)
    {
        var oud = Path.Combine(lokaleMap, Oud);
        var nieuw = Path.Combine(lokaleMap, "ReelStreamer");
        try
        {
            if (Directory.Exists(oud) && !Directory.Exists(nieuw))
            {
                Directory.Move(oud, nieuw);
                using var koppel = Process.Start(new ProcessStartInfo("cmd.exe", $"/c mklink /J \"{oud}\" \"{nieuw}\"") { CreateNoWindow = true, UseShellExecute = false });
                koppel?.WaitForExit();
            }
            // Het oude opstartcommando wijst naar een bestand dat niet meer bestaat.
            using var run = Registry.CurrentUser.OpenSubKey(RunSleutel, writable: true);
            run?.DeleteValue(Oud, throwOnMissingValue: false);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or System.ComponentModel.Win32Exception)
        {
            Trace.TraceWarning($"Gegevens van {Oud} niet overgezet: {e.Message}");
        }
        return Path.Combine(nieuw, "data");
    }
}
