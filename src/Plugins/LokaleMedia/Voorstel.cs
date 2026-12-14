using ReelStreamer.Core.Bibliotheek;

namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Stelt uit de titel en de bestandsnamen de soort en de doelmap voor; de gebruiker kan beide aanpassen.</summary>
public static class Voorstel
{
    private static readonly string[] Video = [".mkv", ".mp4", ".m4v", ".avi", ".ts", ".mov", ".wmv", ".mpg", ".iso"];
    private static readonly string[] Audio = [".mp3", ".flac", ".m4a", ".aac", ".ogg", ".opus", ".wav", ".dts"];
    private static readonly string[] Ondertitel = [".srt", ".ass", ".ssa", ".sub", ".idx", ".vtt"];

    /// <summary>Alleen media gaat mee; nfo, par2, nzb, programma's en samples blijven in de download.</summary>
    public static bool IsMedia(string naam)
    {
        var ext = Path.GetExtension(naam).ToLowerInvariant();
        if (Path.GetFileNameWithoutExtension(naam).Contains("sample", StringComparison.OrdinalIgnoreCase) && Video.Contains(ext)) return false;
        return Video.Contains(ext) || Audio.Contains(ext) || Ondertitel.Contains(ext);
    }

    /// <summary>Bij een eigen soort gaat alles mee (ook programma's), behalve de downloadresten.</summary>
    public static bool IsInhoud(string naam) => Path.GetExtension(naam).ToLowerInvariant() is not (".nzb" or ".par2" or ".sfv" or ".srr");

    public static (string Soort, string Map) Maak(string titel, IReadOnlyList<string> namen)
    {
        var media = namen.Where(IsMedia).ToList();
        if (media.Any(n => Audio.Contains(Path.GetExtension(n).ToLowerInvariant()))
            && !media.Any(n => Video.Contains(Path.GetExtension(n).ToLowerInvariant())))
        {
            var delen = titel.Split(" - ", 2, StringSplitOptions.TrimEntries);
            return ("muziek", string.Join('/', delen.Select(Schoon)));
        }
        // Een aflevering herken je aan de bestandsnaam (S01E02), ook als de titel alleen de serienaam is.
        var aflevering = media.Select(Path.GetFileNameWithoutExtension).FirstOrDefault(n => IsSerie(n!));
        var delenPad = StrmBibliotheek.RelatiefPad(aflevering ?? titel).Split('/');
        return (delenPad[0] == "Series" ? "series" : "films", string.Join('/', delenPad[1..^1]));
    }

    private static bool IsSerie(string naam) => StrmBibliotheek.RelatiefPad(naam).StartsWith("Series/", StringComparison.Ordinal);

    public static string Schoon(string deel)
        => string.Concat(deel.Where(c => !"<>:\"/\\|?*".Contains(c) && !char.IsControl(c))).Trim(' ', '.');
}
