using System.Globalization;
using System.Text.RegularExpressions;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Core.Spotnet;

/// <summary>Kiest per aflevering één release, zodat een ontvanger (Jellyfin e.d.) de lijst alleen nog hoeft over te nemen.</summary>
public static partial class SerieKeuze
{
    /// <summary>1080p, dan 720p, dan onbekend, 4K als laatste.</summary>
    public static int Rang(string? resolutie) => resolutie switch { "1080p" => 0, "720p" => 1, "2160p" => 3, _ => 2 };

    /// <summary>Losse afleveringen eerst; wat alleen in een gelezen seizoenspakket zit, komt daaruit (met de bestandsnaam). Nieuwste eerst.</summary>
    public static List<AfleveringSpot> Kies(IReadOnlyList<AfleveringSpot> spots, IReadOnlyDictionary<string, string[]> inhoud)
    {
        var uit = new Dictionary<(int, int), AfleveringSpot>();
        foreach (var s in spots.Where(s => s.Seizoen is not null && s.Aflevering is not null).OrderBy(s => Rang(s.Resolutie)))
            uit.TryAdd((s.Seizoen!.Value, s.Aflevering!.Value), s);
        foreach (var pakket in Pakketten(spots).Where(p => inhoud.ContainsKey(p.MessageId)))
            foreach (var naam in inhoud[pakket.MessageId])
                if (Aflevering(naam, pakket.Titel) is var (seizoen, nummer))
                    uit.TryAdd((seizoen, nummer), pakket with { Seizoen = seizoen, Aflevering = nummer, Bestand = naam });
        return [.. uit.Values.OrderByDescending(a => a.Datum).ThenByDescending(a => a.Seizoen).ThenBy(a => a.Aflevering)];
    }

    /// <summary>Per seizoen het beste pakket dat nog gelezen moet worden; niets als een beter of gelijk pakket al bekend is.</summary>
    public static IEnumerable<AfleveringSpot> TeLezen(IEnumerable<AfleveringSpot> spots, Func<string, PakketStand> stand)
    {
        foreach (var seizoen in Pakketten(spots).GroupBy(s => s.Seizoen))
            foreach (var pakket in seizoen)
            {
                var nu = stand(pakket.MessageId);
                if (nu is PakketStand.Mislukt or PakketStand.Wacht) continue;         // dan het volgende pakket van dit seizoen
                if (nu == PakketStand.Nieuw) yield return pakket;
                break;
            }
    }

    private static IEnumerable<AfleveringSpot> Pakketten(IEnumerable<AfleveringSpot> spots) => spots
        .Where(s => s.Seizoen is not null && s.Aflevering is null).OrderBy(s => Rang(s.Resolutie)).ThenByDescending(s => s.Datum);

    /// <summary>De bestanden waarvan de aflevering te lezen is.</summary>
    public static string[] Bruikbaar(IEnumerable<string> bestanden, string spotTitel) => [.. bestanden
        .Where(n => NzbOpslag.IsVideo(n) && !n.Contains("sample", StringComparison.OrdinalIgnoreCase) && Aflevering(n, spotTitel) is not null).Distinct()];

    /// <summary>Uit de bestandsnaam; alleen bij "E05" komt het seizoen uit de spottitel.</summary>
    public static (int Seizoen, int Nummer)? Aflevering(string bestand, string spotTitel)
    {
        var naam = bestand[(bestand.LastIndexOfAny(['/', '\\']) + 1)..];
        if (Volledig().Match(naam) is { Success: true } vol) return (Getal(vol, "s"), Getal(vol, "e"));
        return Los().Match(naam) is { Success: true } los && Seizoen().Match(spotTitel) is { Success: true } s ? (Getal(s, "s"), Getal(los, "e")) : null;
    }

    private static int Getal(Match m, string groep) => int.Parse(m.Groups[groep].Value, CultureInfo.InvariantCulture);

    private const RegexOptions Opties = RegexOptions.IgnoreCase | RegexOptions.CultureInvariant;
    [GeneratedRegex(@"(?<![a-z])S(?<s>[0-9]{1,2})[ ._-]?E(?<e>[0-9]{1,3})(?![0-9])|(?<![0-9])(?<s>[0-9]{1,2})x(?<e>[0-9]{2})(?![0-9])", Opties)] private static partial Regex Volledig();
    [GeneratedRegex(@"(?<![a-z0-9])(?:E|Ep|Afl|Aflevering|Episode)[ ._-]?(?<e>[0-9]{1,3})(?![0-9])", Opties)] private static partial Regex Los();
    [GeneratedRegex(@"(?<![a-z])(?:S|Seizoen[ ._-]?|Season[ ._-]?)(?<s>[0-9]{1,2})(?![0-9])", Opties)] private static partial Regex Seizoen();
}
