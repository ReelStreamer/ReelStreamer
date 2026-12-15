using System.Text;

namespace ReelStreamer.Core.Nntp;

public sealed partial class NntpVerbinding
{
    /// <summary>STAT: bestaat het artikel nog (223) of niet (430)? Haalt niets op (5.8).</summary>
    public async Task<bool> StatAsync(string messageId, CancellationToken ct)
    {
        var id = messageId.Trim().Trim('<', '>');
        if (id.Length == 0 || id.AsSpan().IndexOfAny("\r\n <>") >= 0) throw new ArgumentException("Ongeldige Message-ID", nameof(messageId));
        var (code, tekst) = await OpdrachtAsync($"STAT <{id}>", ct).ConfigureAwait(false);
        return code switch { 223 => true, 430 => false, _ => throw new NntpFout(code, $"STAT mislukt: {tekst}") };
    }

    /// <summary>GROUP: kiest de groep; geeft laagste en hoogste artikelnummer.</summary>
    public async Task<(long Laag, long Hoog)> GroepAsync(string groep, CancellationToken ct)
    {
        if (groep.Length == 0 || groep.AsSpan().IndexOfAny("\r\n ") >= 0) throw new ArgumentException("Ongeldige groep", nameof(groep));
        var (code, tekst) = await OpdrachtAsync($"GROUP {groep}", ct).ConfigureAwait(false);
        if (code != 211) throw new NntpFout(code, $"GROUP mislukt: {tekst}");
        var d = tekst.Split(' ', StringSplitOptions.RemoveEmptyEntries);   // 211 aantal laag hoog groep
        return d.Length >= 4 && long.TryParse(d[2], out var laag) && long.TryParse(d[3], out var hoog)
            ? (laag, hoog) : throw new NntpFout(code, $"Onverwacht GROUP-antwoord: {tekst}");
    }

    /// <summary>XOVER van..tot in de gekozen groep. Teksten als Latin-1 (byte-getrouw, nodig voor handtekeningen).</summary>
    public async Task<List<OverzichtRegel>> XoverAsync(long van, long tot, CancellationToken ct)
    {
        var (code, tekst) = await OpdrachtAsync($"XOVER {van}-{tot}", ct).ConfigureAwait(false);
        if (code == 423 || code == 420) return [];                              // geen artikelen in dit bereik
        if (code != 224) throw new NntpFout(code, $"XOVER mislukt: {tekst}");
        var uit = new List<OverzichtRegel>();
        while (true)
        {
            var (start, lengte) = await LeesRegelAsync(ct, slaTeLangOver: true).ConfigureAwait(false);
            if (lengte < 0) continue;
            var regel = buffer.AsSpan(start, lengte);
            if (regel.Length == 1 && regel[0] == '.') break;
            if (regel.Length > 0 && regel[0] == '.') regel = regel[1..];
            var v = Encoding.Latin1.GetString(regel).Split('\t');
            if (v.Length >= 5 && long.TryParse(v[0], out var nr))
                uit.Add(new OverzichtRegel(nr, v[1], v[2], v[3], v[4]));
        }
        return uit;
    }
}
