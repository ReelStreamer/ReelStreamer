using System.Globalization;
using System.Text;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Core.Bibliotheek;

/// <summary>
/// Namen van <c>.strm</c>-bestanden in de mappen die Jellyfin, Kodi en Emby verwachten:
/// <c>Films/Titel (Jaar)/Titel (Jaar).strm</c> en <c>Series/Titel/Season 01/Titel S01E02.strm</c>.
/// </summary>
public static class StrmBibliotheek
{
    /// <summary>Relatief pad (met / ) voor een release; <paramref name="jaar"/> en <paramref name="titel"/> uit TMDB gaan voor.</summary>
    public static string RelatiefPad(string releaseNaam, string? titel = null, int? jaar = null)
    {
        var r = ReleaseNaam.Lees(releaseNaam);
        var naam = Veilig(titel ?? r.Titel);
        if (r.IsSerie)
        {
            var s = r.Seizoen!.Value;
            var bestand = r.Aflevering is { } a ? $"{naam} S{s:00}E{a:00}" : $"{naam} S{s:00}";
            return $"Series/{naam}/Season {s.ToString("00", CultureInfo.InvariantCulture)}/{bestand}.strm";
        }
        var j = jaar ?? r.Jaar;
        var map = j is { } x ? $"{naam} ({x})" : naam;
        return $"Films/{map}/{map}.strm";
    }

    /// <summary>Geen tekens die Windows/Linux/SMB weigeren; geen punten of spaties aan het eind; niet leeg.</summary>
    internal static string Veilig(string naam)
    {
        var sb = new StringBuilder(naam.Length);
        foreach (var ch in naam)
            sb.Append(ch < 32 || "<>:\"/\\|?*".Contains(ch) ? ' ' : ch);
        var uit = string.Join(' ', sb.ToString().Split(' ', StringSplitOptions.RemoveEmptyEntries)).TrimEnd('.', ' ');
        if (uit.Length > 120) uit = uit[..120].TrimEnd('.', ' ');
        return uit.Length == 0 || uit is "." or ".." ? "Onbekend" : uit;
    }
}
