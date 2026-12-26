using System.Text.RegularExpressions;

namespace ReelStreamer.Core.Spotnet;

/// <summary>Herkent aan de kenmerken en de titel of een release in het Nederlands te volgen is.</summary>
public static partial class FilmTaal
{
    /// <summary>Nederlands ondertiteld of gesproken, volgens de plaatser.</summary>
    /// <param name="subcats">De Spotnet-kenmerken, zoals "|a9|c6|z0|"; c1, c2 en c6 = NL ondertiteld, c11 = NL gesproken.</param>
    public static bool IsNederlands(string titel, string subcats) =>
        !Zonder().IsMatch(titel) && (Kenmerk().IsMatch(subcats) || InTitel().IsMatch(titel));

    [GeneratedRegex(@"\|c(?:1|2|6|11)\|")] private static partial Regex Kenmerk();
    [GeneratedRegex(@"\b(?:geen|zonder|no)[ ._-]*(?:(?:nl|dutch|nederlandse?)[ ._-]*)?(?:subs?|ondertitel(?:s|ing)?)\b", RegexOptions.IgnoreCase)] private static partial Regex Zonder();
    [GeneratedRegex(@"\b(?:nl|dutch|nederlandse?)[ ._-]*(?:subs?|subbed|ondertitel(?:s|ing|d)?|gesproken|audio)\b", RegexOptions.IgnoreCase)] private static partial Regex InTitel();
}
