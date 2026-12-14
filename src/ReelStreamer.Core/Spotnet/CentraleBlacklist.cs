using System.Xml;
using System.Xml.Linq;

namespace ReelStreamer.Core.Spotnet;

/// <summary>De bron van de blacklist was niet bruikbaar; de oude lijst blijft staan.</summary>
public sealed class BlacklistFout(string melding) : Exception(melding);

/// <summary>
/// Centrale Spotnet-blacklist van een adres dat de gebruiker zelf instelt: een tekstbestand met per regel een
/// spotter-id, of XML met publieke sleutels (&lt;Keys&gt;&lt;Key&gt;base64&lt;/Key&gt;&lt;/Keys&gt;). Spots en reacties van die spotters verdwijnen uit de lijsten, naast de eigen blokkades.
/// </summary>
public sealed class CentraleBlacklist(SpotIndex index, HttpMessageHandler? handler = null)
{
    private const int MaxBytes = 5 << 20;
    private readonly HttpClient http = new(handler ?? new SocketsHttpHandler()) { Timeout = TimeSpan.FromSeconds(30), MaxResponseContentBufferSize = MaxBytes };

    public static bool GeldigAdres(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var u) && u.Scheme is "http" or "https" && u.UserInfo.Length == 0;

    /// <summary>Ids uit de tekst: eerste woord per regel; lege regels en commentaar (#, //) tellen niet.</summary>
    internal static List<string> Lees(string tekst)
    {
        if (tekst.TrimStart('\uFEFF', ' ', '\r', '\n', '\t').StartsWith('<')) return LeesSleutels(tekst);
        var uit = new HashSet<string>(StringComparer.Ordinal);
        foreach (var regel in tekst.Split('\n'))
        {
            var r = regel.Trim().TrimStart('\uFEFF');
            if (r.Length == 0 || r.StartsWith('#') || r.StartsWith("//", StringComparison.Ordinal)) continue;
            var id = r.Split([' ', '\t', ';', ','], 2)[0];
            if (id.Length is >= 3 and <= 64 && id.All(c => char.IsAsciiLetterOrDigit(c) || "+/=_-".Contains(c))) uit.Add(id);
        }
        return [.. uit];
    }

    /// <summary>XML-lijst: elke sleutel wordt de spotter-id; onleesbare sleutels tellen niet.</summary>
    private static List<string> LeesSleutels(string tekst)
    {
        const string webpagina = "Het adres geeft een webpagina terug, geen lijst.";
        XElement wortel;
        try
        {
            using var lezer = XmlReader.Create(new StringReader(tekst.TrimStart('\uFEFF', ' ', '\r', '\n', '\t')),
                new XmlReaderSettings { DtdProcessing = DtdProcessing.Prohibit, XmlResolver = null });
            wortel = XElement.Load(lezer);
        }
        catch (XmlException) { throw new BlacklistFout(webpagina); }
        if (wortel.Name.LocalName != "Keys") throw new BlacklistFout(webpagina);
        var uit = new HashSet<string>(StringComparer.Ordinal);
        foreach (var sleutel in wortel.Elements("Key"))
            if (SpotFormaat.Base64Bytes(sleutel.Value.Trim()) is { Length: >= 16 } bytes) uit.Add(SpotFormaat.SpotterId(bytes));
        return [.. uit];
    }

    public async Task<int> BijwerkenAsync(string url, CancellationToken ct = default)
    {
        if (!GeldigAdres(url)) throw new BlacklistFout("Vul een geldig http(s)-adres in.");
        string tekst;
        try { tekst = await http.GetStringAsync(url, ct).ConfigureAwait(false); }
        catch (HttpRequestException) { throw new BlacklistFout("De blacklist kon niet worden opgehaald."); }
        catch (TaskCanceledException) when (!ct.IsCancellationRequested) { throw new BlacklistFout("De bron reageert niet."); }
        var ids = Lees(tekst);
        if (ids.Count == 0) throw new BlacklistFout("Geen spotter-ids gevonden; de oude lijst blijft staan.");
        await index.ZetZwartelijstAsync(ids, url, ct).ConfigureAwait(false);
        return ids.Count;
    }
}
