using System.Diagnostics;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>Herstelbestanden maken met par2cmdline (moet op de server staan).</summary>
public static class Par2Maker
{
    public static async Task<IReadOnlyList<FileInfo>> MaakAsync(string map, IReadOnlyList<FileInfo> bestanden, int procent, CancellationToken ct)
    {
        if (procent == 0) return bestanden;
        var start = new ProcessStartInfo("par2") { WorkingDirectory = map, UseShellExecute = false };
        foreach (var a in Argumenten(bestanden, procent)) start.ArgumentList.Add(a);
        Process proces;
        try { proces = Process.Start(start)!; }
        catch (System.ComponentModel.Win32Exception) { throw new IOException("par2 staat niet op de server. Installeer het of kies 0% herstel."); }
        using (proces)
        {
            try { await proces.WaitForExitAsync(ct); }
            catch (OperationCanceledException) { proces.Kill(true); throw; }
            if (proces.ExitCode != 0) throw new IOException("De herstelbestanden konden niet worden gemaakt.");
        }
        return [.. bestanden, .. new DirectoryInfo(map).GetFiles("*.par2").OrderBy(f => f.Name)];
    }

    public static IEnumerable<string> Argumenten(IReadOnlyList<FileInfo> bestanden, int procent)
        => new[] { "create", "-q", $"-r{procent}", "--", Path.GetFileNameWithoutExtension(bestanden[0].Name) + ".par2" }
            .Concat(bestanden.Select(b => b.Name));
}
