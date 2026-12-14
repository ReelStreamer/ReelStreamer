using System.Text.RegularExpressions;

namespace ReelStreamer.Core.Spotnet;

public sealed partial class SpotIndex
{
    [GeneratedRegex(@"(?:\btt|imdbid-)(\d{7,9})(?!\d)", RegexOptions.IgnoreCase)]
    private static partial Regex ImdbNummer();

    /// <summary>Het IMDb-nummer uit de bewaarde spottekst; null als er geen of meer dan één verschillend nummer staat.</summary>
    public string? ImdbVan(string messageId)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT json FROM details WHERE messageid = $m";
        cmd.Parameters.AddWithValue("$m", messageId.Trim().Trim('<', '>'));
        return cmd.ExecuteScalar() is string json ? LeesImdb(json) : null;
    }

    internal static string? LeesImdb(string tekst)
    {
        var nummers = ImdbNummer().Matches(tekst).Select(m => m.Groups[1].Value).Distinct().Take(2).ToList();
        return nummers.Count == 1 ? "tt" + nummers[0] : null;
    }
}
