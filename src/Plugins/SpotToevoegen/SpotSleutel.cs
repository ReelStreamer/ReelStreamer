using System.Security.Cryptography;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>De eigen ondertekensleutel (bepaalt je spotter-id). Blijft in de datamap van de plugin.</summary>
public static class SpotSleutel
{
    public static RSA Laad(string map)
    {
        var pad = Path.Combine(map, "spot-rsa.pem");
        if (File.Exists(pad))
        {
            var bestaand = RSA.Create();
            bestaand.ImportFromPem(File.ReadAllText(pad));
            return bestaand;
        }
        Directory.CreateDirectory(map);
        var nieuw = RSA.Create(1024);   // Spotnet-lezers verwachten korte sleutels (kopregels).
        var opties = new FileStreamOptions { Mode = FileMode.CreateNew, Access = FileAccess.Write };
        if (!OperatingSystem.IsWindows()) opties.UnixCreateMode = UnixFileMode.UserRead | UnixFileMode.UserWrite;
        using var schrijver = new StreamWriter(pad, opties);
        schrijver.Write(nieuw.ExportPkcs8PrivateKeyPem());
        return nieuw;
    }
}
