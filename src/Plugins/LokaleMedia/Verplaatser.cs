namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Verplaatst bestanden veilig: binnen de hoofdmap, nooit overschrijven, bron pas weg als de kopie compleet is.</summary>
public static class Verplaatser
{
    /// <summary>Volledig doelpad van de map, of null als de invoer buiten de hoofdmap komt.</summary>
    public static string? Doelmap(string hoofdmap, string map)
    {
        var delen = map.Split('/', StringSplitOptions.TrimEntries);
        if (delen.Any(d => d.Length == 0 || d.StartsWith('.') || d.Any(c => "<>:\"\\|?*".Contains(c) || char.IsControl(c)))) return null;
        return Path.GetFullPath(Path.Combine([hoofdmap, .. delen]));
    }

    /// <summary>Controleert eerst alle doelen; geeft een melding terug als er niets mag gebeuren.</summary>
    public static string? Controleer(IReadOnlyList<Stap> stappen)
    {
        var doelen = stappen.Select(s => Path.Combine(s.Doelmap, Path.GetFileName(s.Bron))).ToList();
        if (doelen.Distinct(StringComparer.OrdinalIgnoreCase).Count() != doelen.Count) return "Twee bestanden hebben dezelfde naam.";
        var bestaat = doelen.FirstOrDefault(File.Exists);
        return bestaat is null ? null : $"Bestaat al, er is niets verplaatst: {Path.GetFileName(bestaat)}";
    }

    public static async Task VerplaatsAsync(string bron, string doelmap, Action<long> voortgang, CancellationToken ct)
    {
        Directory.CreateDirectory(doelmap);
        var doel = Path.Combine(doelmap, Path.GetFileName(bron));
        var deel = doel + ".deel";
        try
        {
            await using (var lees = File.OpenRead(bron))
            await using (var schrijf = new FileStream(deel, FileMode.Create, FileAccess.Write))
            {
                var buffer = new byte[1 << 20];
                int n;
                while ((n = await lees.ReadAsync(buffer, ct)) > 0)
                {
                    await schrijf.WriteAsync(buffer.AsMemory(0, n), ct);
                    voortgang(n);
                }
                if (schrijf.Length != lees.Length) throw new IOException("De kopie is niet compleet.");
            }
            File.Move(deel, doel, overwrite: false);
        }
        finally { if (File.Exists(deel)) File.Delete(deel); }
        File.Delete(bron);
    }
}
