namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Een map met de mappen erin; Ouder is leeg bovenaan.</summary>
public sealed record MapLijst(string Pad, string? Ouder, List<string> Mappen, string? Fout);

/// <summary>Voor "Bladeren" bij het kiezen van een map. Geeft alleen mapnamen, nooit bestanden.</summary>
public static class Bladeren
{
    private const int Max = 1000;

    public static MapLijst Lees(string? pad)
    {
        if (string.IsNullOrWhiteSpace(pad))
        {
            // Windows heeft geen ene bovenste map: daar zijn dat de stations.
            if (OperatingSystem.IsWindows()) return new("", null, [.. DriveInfo.GetDrives().Where(d => d.IsReady).Select(d => d.Name)], null);
            pad = "/";
        }
        if (!Path.IsPathFullyQualified(pad)) return new(pad, "", [], "Geef een volledig pad.");
        try
        {
            var vol = Path.GetFullPath(pad);
            var ouder = Path.GetDirectoryName(vol) ?? (OperatingSystem.IsWindows() ? "" : null);
            var opties = new EnumerationOptions { IgnoreInaccessible = true };
            var mappen = new DirectoryInfo(vol).EnumerateDirectories("*", opties).Select(d => d.FullName)
                .Order(StringComparer.OrdinalIgnoreCase).Take(Max).ToList();
            return new(vol, ouder, mappen, null);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException)
        {
            return new(pad, Path.GetDirectoryName(pad), [], "Deze map kon niet worden gelezen.");
        }
    }
}
