using System.Text.RegularExpressions;
using Microsoft.Data.Sqlite;

namespace ReelStreamer.Core.Spotnet;

/// <summary>Filters zonder subcategoriecode (resolutie, grootte, reacties, datum). Vaste lijst: onbekende namen tellen niet mee.</summary>
public sealed partial class SpotIndex
{
    private static readonly Dictionary<string, string> Resoluties = new(StringComparer.Ordinal)
    {
        ["2160p"] = @"2160p|\b4k\b", ["1080p"] = "1080p|1080i", ["720p"] = "720p", ["x265"] = "x265|h265|hevc",
    };

    private static readonly Dictionary<string, string> TitelFilters = new(StringComparer.Ordinal)
    {
        ["seizoen"] = "compleet|complete|season|seizoen",
        ["game_update"] = @"update|patch|hotfix|\bdlc\b|addon",
        ["game_vr"] = @"\bvr\b|virtual reality|oculus|steamvr|psvr",
        ["game_nl"] = @"\b(nl|nld|nederlands|dutch|nlsubs?)\b",
    };

    private const string Nieuwste = "(SELECT MAX(datum) FROM spots)";

    private static void VoegFunctiesToe(SqliteConnection c) =>
        c.CreateFunction("past", (string patroon, string tekst) => Regex.IsMatch(tekst, patroon, RegexOptions.IgnoreCase), isDeterministic: true);

    private static void VoegExtraFiltersToe(SqliteConnection c, SqliteCommand cmd, IReadOnlyList<string> namen, List<string> waar)
    {
        VoegFunctiesToe(c);
        var resoluties = new List<string>();
        var n = 0;
        string Patroon(string patroon)
        {
            var naam = "$re" + n++;
            cmd.Parameters.AddWithValue(naam, patroon);
            return naam;
        }
        foreach (var naam in namen.Distinct(StringComparer.Ordinal))
        {
            if (Resoluties.TryGetValue(naam, out var resolutie))
                resoluties.Add($"past({Patroon(resolutie)}, s.titel || ' ' || s.tag)" + (naam == "2160p" ? " OR s.subcats LIKE '%|a15|%'" : ""));
            else if (TitelFilters.TryGetValue(naam, out var titel)) waar.Add($"past({Patroon(titel)}, s.titel)");
            else if (naam == "groot") waar.Add($"s.grootte >= {10L * 1024 * 1024 * 1024}");
            else if (naam == "reacties") waar.Add($"EXISTS (SELECT 1 FROM reacties r WHERE r.spot = s.messageid AND {GoedeReactie})");
            else if (naam == "populair") waar.Add($"(SELECT COUNT(*) FROM reacties r WHERE r.spot = s.messageid AND {GoedeReactie}) >= 5");
            else if (naam == "laatste_update") waar.Add($"s.datum >= {Nieuwste} - 14400");
            else if (naam == "24u") waar.Add($"s.datum >= {Nieuwste} - 86400");
            else if (naam == "7d") waar.Add($"s.datum >= {Nieuwste} - 604800");
            else if (naam == "vandaag") waar.Add("date(s.datum, 'unixepoch', 'localtime') = (SELECT date(MAX(datum), 'unixepoch', 'localtime') FROM spots)");
        }
        // Meerdere resoluties: één ervan is genoeg, net als bij de andere keuzelijsten.
        if (resoluties.Count > 0) waar.Add("(" + string.Join(" OR ", resoluties) + ")");
    }
}
