using System.Diagnostics;
using System.Globalization;
using System.Text;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Core.Downloaden;

/// <summary>
/// Adapter: unrar als los programma. Met <c>-vp</c> vraagt unrar op stderr om elk volgend deel en wacht het op antwoord;
/// met <c>p</c> komt de film zelf op stdout. Zo weten we precies hoeveel er al is: bij gewoon uitpakken maakt unrar het
/// bestand meteen op volle grootte aan.
/// </summary>
public sealed class Unrar(string programma) : IMeeUitpakker
{
    private const string Vraag = "[Q]uit ";

    public static Unrar? Zoek() => Programma.Zoek(["unrar", "UnRAR"], [@"C:\Program Files\WinRAR\UnRAR.exe"]) is { } p ? new Unrar(p) : null;

    public async Task<(UitpakUitslag, ArchiefVideo?)> LeesAsync(string eersteDeel, string? wachtwoord, CancellationToken ct)
    {
        var (code, uit) = await Programma.DraaiAsync(programma, ["lt", "-cfg-", "-c-", Wachtwoord(wachtwoord), "--", eersteDeel], ct).ConfigureAwait(false);
        if (code == 11 || uit.Contains("password", StringComparison.OrdinalIgnoreCase) && !uit.Contains("Name:", StringComparison.Ordinal)) return (UitpakUitslag.WachtwoordFout, null);
        return code is 0 or 1 ? (UitpakUitslag.Ok, KiesVideo(uit)) : (UitpakUitslag.Mislukt, null);
    }

    /// <summary>Alleen bij precies één video met die extensie: we kiezen op extensie, zodat vreemde tekens in de naam niet uitmaken.</summary>
    internal static ArchiefVideo? KiesVideo(string lijst)
    {
        var gevonden = new List<ArchiefVideo>();
        string? naam = null;
        long grootte = 0;
        var bestand = false;
        foreach (var regel in lijst.Split('\n').Append(" Name: "))
        {
            var deel = regel.Split(": ", 2, StringSplitOptions.TrimEntries);
            if (deel.Length < 2) continue;
            switch (deel[0])
            {
                case "Name": naam = deel[1]; grootte = 0; bestand = false; break;
                case "Type": bestand = deel[1] == "File"; break;
                case "Size": _ = long.TryParse(deel[1], NumberStyles.None, CultureInfo.InvariantCulture, out grootte); break;
                case "Compression" when bestand && grootte > 0 && naam is not null && NzbOpslag.IsVideo(naam): gevonden.Add(new(naam, grootte, false)); break;
                case "Flags" when bestand && deel[1].Contains("encrypted", StringComparison.Ordinal) && gevonden.Count > 0 && gevonden[^1].Naam == naam:
                    gevonden[^1] = gevonden[^1] with { Versleuteld = true }; break;
            }
        }
        return gevonden.Count == 1 ? gevonden[0] : null;
    }

    public async Task<bool> PakVideoUitAsync(string eersteDeel, ArchiefVideo video, string? wachtwoord, Func<int, Task<bool>> deelBinnen, Stream naar, CancellationToken ct)
    {
        var psi = new ProcessStartInfo(programma) { RedirectStandardOutput = true, RedirectStandardError = true, RedirectStandardInput = true, UseShellExecute = false, CreateNoWindow = true };
        foreach (var a in (string[])["p", "-cfg-", "-vp", "-y", "-idp", Wachtwoord(wachtwoord), "--", eersteDeel, Masker(video)]) psi.ArgumentList.Add(a);
        using var p = Process.Start(psi) ?? throw new IOException("Kan unrar niet starten.");
        using var stop = CancellationTokenSource.CreateLinkedTokenSource(ct);
        try
        {
            var film = p.StandardOutput.BaseStream.CopyToAsync(naar, 1 << 20, stop.Token);
            var vragen = BeantwoordAsync(p, deelBinnen, stop.Token);
            // Kan de film niet weggeschreven worden of komt een deel niet, dan stopt unrar.
            if (await Task.WhenAny(film, vragen).ConfigureAwait(false) == film) await film.ConfigureAwait(false);
            if (!await vragen.ConfigureAwait(false)) return false;
            await film.ConfigureAwait(false);
            await p.WaitForExitAsync(ct).ConfigureAwait(false);
            return p.ExitCode == 0;
        }
        finally
        {
            await stop.CancelAsync().ConfigureAwait(false);
            try { if (!p.HasExited) p.Kill(entireProcessTree: true); } catch (InvalidOperationException) { }
        }
    }

    /// <summary>Leest teken voor teken mee: de vraag eindigt niet met een nieuwe regel.</summary>
    private static async Task<bool> BeantwoordAsync(Process p, Func<int, Task<bool>> deelBinnen, CancellationToken ct)
    {
        var staart = new StringBuilder();
        var teken = new char[1];
        var deel = 0;
        while (await p.StandardError.ReadAsync(teken, ct).ConfigureAwait(false) > 0)
        {
            staart.Append(teken[0]);
            if (staart.Length > 64) staart.Remove(0, 32);
            if (teken[0] != ' ' || !staart.ToString().EndsWith(Vraag, StringComparison.Ordinal)) continue;
            staart.Clear();
            if (!await deelBinnen(++deel).WaitAsync(ct).ConfigureAwait(false)) return false;
            await p.StandardInput.WriteAsync("C\n".AsMemory(), ct).ConfigureAwait(false);
            await p.StandardInput.FlushAsync(ct).ConfigureAwait(false);
        }
        return true;
    }

    public async Task<bool> PakRestUitAsync(string eersteDeel, ArchiefVideo video, string? wachtwoord, string doel, CancellationToken ct)
    {
        List<string> args = ["x", "-cfg-", "-y", "-idq", "-o-", "-ol-", Wachtwoord(wachtwoord), "-x" + Masker(video)];
        args.AddRange(ZevenZip.Uitgesloten.Select(u => "-x" + u));
        args.AddRange(["--", eersteDeel, Path.TrimEndingDirectorySeparator(doel) + Path.DirectorySeparatorChar]);
        var (code, _) = await Programma.DraaiAsync(programma, args, ct).ConfigureAwait(false);
        return code is 0 or 1 or 10;            // 10 = er zat verder niets in
    }

    private static string Masker(ArchiefVideo video) => "*" + Path.GetExtension(video.Naam);

    /// <summary>"-p-" = nooit om een wachtwoord vragen.</summary>
    private static string Wachtwoord(string? w) => "-p" + (string.IsNullOrEmpty(w) ? "-" : w);
}
