using System.Text.RegularExpressions;
using System.Xml;
using System.Xml.Linq;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>Wat de beheerder invult. <see cref="Categorie"/>: 1 = beeld, 2 = geluid, 3 = spellen, 4 = applicaties.</summary>
public sealed record SpotInvoer(int Categorie, IReadOnlyList<string> SubCats, string Titel, string Afzender,
    string Tag, string Omschrijving, string Website)
{
    private const int MaxNzb = 16 * 1024 * 1024;

    /// <returns>Foutmelding, of null als alles klopt.</returns>
    public string? Controleer()
    {
        if (Categorie is < 1 or > 4) return "Kies een categorie.";
        if (SubCats.Count == 0 || SubCats.Any(s => !Regex.IsMatch(s, "^[abcdz][0-9]{1,2}$"))) return "Kies minstens een formaat.";
        if (!SubCats.Any(s => s[0] is 'a')) return "Kies een formaat.";
        if (Titel.Length is 0 or > 120 || (Titel + Tag).Any(c => c is < ' ' or > 'ÿ' or '|')) return "Vul een geldige titel en tag in (geen | of bijzondere tekens).";
        if (!Regex.IsMatch(Afzender, "^[A-Za-z0-9][A-Za-z0-9 _.-]{0,29}$")) return "Vul een geldige afzender in.";
        if (Tag.Length > 25) return "De tag is te lang.";
        if (Omschrijving.Length is 0 or > 9500 || Omschrijving.Any(c => c < ' ' && c is not ('\r' or '\n' or '\t'))) return "Vul een omschrijving in (maximaal 9500 tekens).";
        if (Website.Length > 0 && !Regex.IsMatch(Website, @"^https?://[^\s<>]{1,490}$")) return "Gebruik een geldige http- of https-link.";
        return null;
    }

    /// <summary>Totale grootte van de segmenten; null als het geen bruikbare NZB is.</summary>
    public static long? NzbGrootte(byte[] nzb)
    {
        if (nzb.Length is 0 or > MaxNzb) return null;
        try
        {
            // NZB's hebben vaak een DOCTYPE; die wordt overgeslagen en nooit opgehaald.
            using var lezer = XmlReader.Create(new MemoryStream(nzb), new XmlReaderSettings { DtdProcessing = DtdProcessing.Ignore, XmlResolver = null });
            var wortel = XDocument.Load(lezer).Root;
            if (wortel?.Name.LocalName != "nzb") return null;
            var segmenten = wortel.Descendants().Where(e => e.Name.LocalName == "segment").ToList();
            var groottes = segmenten.Select(s => long.TryParse((string?)s.Attribute("bytes"), out var b) ? b : 0).ToList();
            return segmenten.Count > 0 && groottes.All(b => b > 0) ? groottes.Sum() : null;
        }
        catch (XmlException) { return null; }
    }
}
