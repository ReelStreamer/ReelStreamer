using System.Text.RegularExpressions;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Core.Metadata;

public sealed partial class Tmdb
{
    [GeneratedRegex(@"(?:[\s(\[]+(?:19|20)\d\d[)\]]*|\s+3D)+\s*$", RegexOptions.IgnoreCase)]
    private static partial Regex Staart();

    [GeneratedRegex(@"\s+aka\s+", RegexOptions.IgnoreCase)]
    private static partial Regex Aka();

    /// <summary>Namen om te proberen als de hele titel niets geeft: de delen rond "aka", en zonder jaartal of 3D erachter.</summary>
    internal static IEnumerable<string> AndereNamen(string titel) => Aka().Split(titel)
        .Select(deel => Staart().Replace(deel, "").Trim())
        .Where(deel => deel.Length > 1 && deel != titel).Distinct();

    private async Task<FilmInfo?> ZoekAndereNaamAsync(ReleaseInfo r, string t, CancellationToken ct)
    {
        foreach (var naam in AndereNamen(r.Titel))
            if (await ZoekSoortAsync(r.IsSerie ? "tv" : "movie", naam, r.IsSerie ? null : r.Jaar, t, ct) is { } info) return info;
        return null;
    }
}
