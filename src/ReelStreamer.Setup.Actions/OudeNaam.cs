using System.Diagnostics;

namespace ReelStreamer.Setup.Actions;

/// <summary>Verhuist de gedeelde gegevens van vóór de naamswijziging; draait als SYSTEM tijdens de installatie.</summary>
internal static class OudeNaam
{
    /// <returns><paramref name="dataMap"/>, klaar om aan te maken.</returns>
    public static string Overzetten(string gedeeldeMap, string dataMap)
    {
        var oud = Path.Combine(gedeeldeMap, "NZBstreamer");
        var nieuw = Path.Combine(gedeeldeMap, "ReelStreamer");
        if (!Directory.Exists(oud) || Directory.Exists(nieuw)) return dataMap;
        Directory.Move(oud, nieuw);
        // Een koppeling op de oude plek houdt opgeslagen paden geldig.
        using var koppel = Process.Start(new ProcessStartInfo("cmd.exe", $"/c mklink /J \"{oud}\" \"{nieuw}\"") { CreateNoWindow = true, UseShellExecute = false });
        koppel?.WaitForExit();
        return dataMap;
    }
}
