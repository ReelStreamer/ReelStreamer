using System.Diagnostics;
using System.Globalization;

namespace ReelStreamer.Core.Plugins;

/// <summary>De omgevingsvariabelen waarmee de kern een plugin start.</summary>
internal static class PluginOmgeving
{
    public static void Zet(ProcessStartInfo psi, int poort, string url, string token, string data, string id)
    {
        // Plugins die met de oude SDK zijn gebouwd, kennen alleen de namen van vóór de naamswijziging.
        foreach (var voorvoegsel in (string[])["REELSTREAMER_", "NZBSTREAMER_"])
        {
            psi.Environment[voorvoegsel + "POORT"] = poort.ToString(CultureInfo.InvariantCulture);
            psi.Environment[voorvoegsel + "URL"] = url;
            psi.Environment[voorvoegsel + "TOKEN"] = token;
            psi.Environment[voorvoegsel + "DATA"] = data;
            psi.Environment[voorvoegsel + "PLUGIN"] = id;
        }
    }
}
