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

    public Dictionary<string, string> ImdbVoorCatalogus(IEnumerable<string> ids, CancellationToken ct)
    {
        var uit = new Dictionary<string, string>();
        using var c = Open();
        using var cmd = c.CreateCommand();
        var parameters = ids.Distinct().Select((id, i) => cmd.Parameters.AddWithValue("$m" + i, id).ParameterName).ToArray();
        if (parameters.Length == 0) return uit;
        cmd.CommandText = $"SELECT messageid,json FROM details WHERE messageid IN ({string.Join(",", parameters)})";
        using var r = cmd.ExecuteReader();
        while (r.Read())
        {
            ct.ThrowIfCancellationRequested();
            if (LeesImdb(r.GetString(1)) is { } nummer) uit[r.GetString(0)] = nummer;
        }
        return uit;
    }

    internal static string? LeesImdb(string tekst)
    {
        var nummers = ImdbNummer().Matches(tekst).Select(m => m.Groups[1].Value).Distinct().Take(2).ToList();
        return nummers.Count == 1 ? "tt" + nummers[0] : null;
    }
}
