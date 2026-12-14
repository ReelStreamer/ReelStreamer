using System.Diagnostics;
using System.Text.RegularExpressions;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>Pakt bestanden zonder compressie in delen in: RAR (direct te streamen), anders 7z.</summary>
public static class Inpakker
{
    public static bool AlIngepakt(IReadOnlyList<FileInfo> bestanden)
        => bestanden.All(b => Regex.IsMatch(b.Name, @"\.(rar|r\d\d|\d{3}|par2|7z|zip)$", RegexOptions.IgnoreCase));

    /// <summary>Ongeveer 100 tot 200 delen per upload.</summary>
    public static int DeelMb(long totaal) => totaal <= 5L << 30 ? 50 : totaal <= 20L << 30 ? 100 : 250;

    public static IEnumerable<string> Argumenten(bool rar, int deelMb, string doel, IEnumerable<FileInfo> bestanden)
        => (rar ? new[] { "a", "-m0", "-ep1", "-y", "-idq", $"-v{deelMb}m", "--", doel + ".rar" }
                : ["a", "-t7z", "-mx=0", "-y", $"-v{deelMb}m", "--", doel + ".7z"])
            .Concat(bestanden.Select(b => b.FullName));

    public static async Task<(string Map, IReadOnlyList<FileInfo> Bestanden)> PakInAsync(string werkmap, IReadOnlyList<FileInfo> bestanden, CancellationToken ct)
    {
        var map = Directory.CreateDirectory(Path.Combine(werkmap, "delen")).FullName;
        var naam = Path.GetFileNameWithoutExtension(bestanden[0].Name);
        var doel = Path.Combine(map, naam.Length > 0 ? naam : "upload");
        var deelMb = DeelMb(bestanden.Sum(b => b.Length));
        if (!await ProbeerAsync("rar", Argumenten(true, deelMb, doel, bestanden), ct)
            && !await ProbeerAsync("7z", Argumenten(false, deelMb, doel, bestanden), ct))
            throw new IOException("Geen rar en geen 7z op de server. Kies 'Niet inpakken'.");
        foreach (var b in bestanden) b.Delete();   // de delen bevatten alles; maakt schijfruimte vrij
        return (map, new DirectoryInfo(map).GetFiles().OrderBy(f => f.Name).ToList());
    }

    /// <returns>false als het programma er niet is.</returns>
    private static async Task<bool> ProbeerAsync(string programma, IEnumerable<string> argumenten, CancellationToken ct)
    {
        var start = new ProcessStartInfo(programma) { UseShellExecute = false, RedirectStandardOutput = true };
        foreach (var a in argumenten) start.ArgumentList.Add(a);
        Process proces;
        try { proces = Process.Start(start)!; }
        catch (System.ComponentModel.Win32Exception) { return false; }
        using (proces)
        {
            var uitvoer = proces.StandardOutput.ReadToEndAsync(ct);
            try { await proces.WaitForExitAsync(ct); await uitvoer; }
            catch (OperationCanceledException) { proces.Kill(true); throw; }
            return proces.ExitCode == 0 ? true : throw new IOException($"Inpakken met {programma} is mislukt.");
        }
    }
}
