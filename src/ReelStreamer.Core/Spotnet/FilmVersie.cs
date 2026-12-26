using System.Globalization;
using System.Text.RegularExpressions;

namespace ReelStreamer.Core.Spotnet;

/// <summary>Herkent spots die niet als losse film te spelen zijn: verzamelpakketten, schijfkopieën en 3D.</summary>
public static partial class FilmVersie
{
    /// <summary>Meer films in één pakket ("Complete Collection (1982-2019)"). "Collection 4/5 Rambo (2008)" is er wel één.</summary>
    public static bool IsVerzameling(string titel)
    {
        if (Deel().IsMatch(titel)) return false;
        // "(2019-2020)" is één film met twee jaartallen; pas vanaf twee jaar verschil is het een reeks.
        if (Jaren().Matches(titel).Any(m => Getal(m, "tot") - Getal(m, "van") >= 2)) return true;
        return Reeks().IsMatch(titel) || (Collectie().IsMatch(titel) && !Jaar().IsMatch(titel));
    }

    /// <summary>Een hele dvd of blu-ray, of 3D: die speelt vaak niet. Alleen gebruiken om een andere versie voor te laten gaan.</summary>
    /// <param name="subcats">De Spotnet-kenmerken, zoals "|a3|c0|z0|"; a3 = dvd5, a10 = dvd9.</param>
    public static bool IsSchijf(string titel, string subcats) =>
        subcats.Contains("|a3|", StringComparison.Ordinal) || subcats.Contains("|a10|", StringComparison.Ordinal) || Schijf().IsMatch(titel);

    private static int Getal(Match m, string naam) => int.Parse(m.Groups[naam].Value, CultureInfo.InvariantCulture);

    [GeneratedRegex(@"(?<!\d)(?<van>(?:19|20)\d\d)\s?(?:-|–|t/?m)\s?(?<tot>(?:19|20)\d\d)(?![\dx])", RegexOptions.IgnoreCase)] private static partial Regex Jaren();
    [GeneratedRegex(@"\b(?:trilog(?:y|ie)|quadrilog(?:y|ie)|tetralog(?:y|ie)|pentalog(?:y|ie)|anthology|(?<!\d)\d{1,2}[ .-]?(?:movies|films|movie[ .-]?collection))\b", RegexOptions.IgnoreCase)] private static partial Regex Reeks();
    [GeneratedRegex(@"\b(?:box ?set|collection|collectie)\b", RegexOptions.IgnoreCase)] private static partial Regex Collectie();
    [GeneratedRegex(@"(?<!\d)(?:19|20)\d\d(?!\d)")] private static partial Regex Jaar();
    [GeneratedRegex(@"(?<!\d)\d{1,2}\s?(?:/|van|of)\s?\d{1,2}(?!\d)", RegexOptions.IgnoreCase)] private static partial Regex Deel();
    [GeneratedRegex(@"\b(?:3D|BDMV|BDISO|ISO|BD(?:25|50|66|100)|COMPLETE[ ._](?:UHD[ ._])?BLU-?RAY|DVD[59]|DVD-?R|VIDEO_TS)\b", RegexOptions.IgnoreCase)] private static partial Regex Schijf();
}
