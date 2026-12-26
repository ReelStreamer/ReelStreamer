using System.Globalization;
using System.Text.RegularExpressions;

namespace ReelStreamer.Core.Spotnet;

public static partial class ReleaseNaam
{
    /// <summary>
    /// Het afleveringsnummer dat los achter het seizoen staat: "S34-Ep.8398" of "Seizoen 3 (2024) afl 8 (van 10)".
    /// Null bij een reeks ("afl 1 t/m 10", "Ep.01-04", "afl 5, 6 en 7") of een compleet seizoen: dat is een pakket.
    /// </summary>
    private static int? LosseAflevering(string naSeizoen)
    {
        if (Compleet().IsMatch(naSeizoen)) return null;
        var nummers = Nummer().Matches(naSeizoen);
        if (nummers.Count != 1 || Reeks().IsMatch(naSeizoen[(nummers[0].Index + nummers[0].Length)..])) return null;
        return int.Parse(nummers[0].Groups["e"].Value, CultureInfo.InvariantCulture);
    }

    // "6 afl. 1080p" is een aantal, geen nummer; vandaar geen cijfer ervoor.
    [GeneratedRegex(@"(?<![a-z]|\d\s?)(?:aflevering|episode|afl|ep|e)\s?[-#]?\s?(?<e>\d{1,4})(?!\d|[pk]\b)", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Nummer();
    [GeneratedRegex(@"^\s*(?:[-–,&+/]|en\b|and\b|t\s?/?\s?m|tot|to\b)\s*(?:t/?m\s*)?(?:aflevering|episode|afl|ep|e)?\s?\d{1,4}(?![\dpk])", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Reeks();
    [GeneratedRegex(@"\b(?:compleet|complete)\b", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)] private static partial Regex Compleet();
}
