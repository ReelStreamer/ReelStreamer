using System.Text.RegularExpressions;
using ReelStreamer.Core.Nzb;

namespace ReelStreamer.Core.Downloaden;

public sealed partial class DownloadBeheer
{
    /// <summary>Per bestand een eigen veilige naam: dubbele namen in een NZB krijgen een volgnummer.</summary>
    private static Dictionary<NzbBestand, string> UniekeNamen(IReadOnlyList<NzbBestand> lijst)
    {
        var namen = new Dictionary<NzbBestand, string>(ReferenceEqualityComparer.Instance);
        var bezet = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        foreach (var b in lijst)
        {
            var naam = Veilig(b.Bestandsnaam);
            for (var nr = 2; !bezet.Add(naam); nr++)
                naam = $"{Path.GetFileNameWithoutExtension(Veilig(b.Bestandsnaam))} ({nr}){Path.GetExtension(Veilig(b.Bestandsnaam))}";
            namen[b] = naam;
        }
        return namen;
    }

    /// <summary>Het archief waar 7-Zip mee moet beginnen: .part1.rar, .rar, .7z(.001) of .zip.</summary>
    public static NzbBestand? EersteArchief(IEnumerable<NzbBestand> lijst)
    {
        var l = lijst.ToList();
        return l.FirstOrDefault(b => DeelEen().IsMatch(b.Bestandsnaam))
            ?? l.FirstOrDefault(b => b.Bestandsnaam.EndsWith(".rar", StringComparison.OrdinalIgnoreCase) && !DeelN().IsMatch(b.Bestandsnaam))
            ?? l.FirstOrDefault(b => b.Bestandsnaam.EndsWith(".7z", StringComparison.OrdinalIgnoreCase) || b.Bestandsnaam.EndsWith(".7z.001", StringComparison.OrdinalIgnoreCase))
            ?? l.FirstOrDefault(b => b.Bestandsnaam.EndsWith(".zip", StringComparison.OrdinalIgnoreCase));
    }

    public static bool IsPar2(string naam) => naam.EndsWith(".par2", StringComparison.OrdinalIgnoreCase);

    /// <summary>Alleen de bestandsnaam, zonder mappen of ongeldige tekens (NZB-namen zijn niet te vertrouwen).</summary>
    internal static string Veilig(string naam)
    {
        var n = Path.GetFileName(naam.Replace('\\', '/'));
        foreach (var c in Path.GetInvalidFileNameChars()) n = n.Replace(c, '_');
        return n is "" or "." or ".." ? "_" : n;
    }

    [GeneratedRegex(@"\.part0*1\.rar$", RegexOptions.IgnoreCase)] private static partial Regex DeelEen();
    [GeneratedRegex(@"\.part\d+\.rar$", RegexOptions.IgnoreCase)] private static partial Regex DeelN();
}
