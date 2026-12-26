using System.Text.RegularExpressions;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Rar;
using ReelStreamer.Core.Yenc;

namespace ReelStreamer.Core.Streamen;

public sealed partial class StreamSessies
{
    /// <summary>Wat zit er in het RAR-archief? Wachtwoorden in dezelfde volgorde als bij afspelen.</summary>
    public async Task<IReadOnlyList<RarNaam>> InhoudAsync(NzbDocument nzb, string? wachtwoord, CancellationToken ct, string? beschrijving = null,
        IEnumerable<string>? bekend = null, int max = WachtwoordKandidaten.Maximum)
    {
        var delen = nzb.Bestanden.Where(b => IsRarVolume(b.Bestandsnaam)).ToList();     // al gesorteerd (NzbDocument.Sorteer)
        if (delen.Count == 0) throw new GeenVideo("Geen RAR-archief in deze NZB.");
        var kandidaten = WachtwoordKandidaten.MaakTot(max, [wachtwoord, WachtwoordUit(nzb)], WachtwoordKandidaten.UitTekst(beschrijving), bekend ?? []);
        var (eerste, gebruikt) = await MetWachtwoordAsync(kandidaten, k => LeesDeelAsync(delen[0], k, ct)).ConfigureAwait(false);

        // Meerdere archieven door elkaar kan de speler niet openen; noem dan alleen wat in het eerste deel staat.
        if (delen.Count == 1 || delen.Select(d => ReeksNaam().Replace(d.Bestandsnaam, "")).Distinct(StringComparer.OrdinalIgnoreCase).Count() > 1)
            return eerste.Namen;

        var gelezen = new SortedDictionary<int, RarDeel> { [0] = eerste };
        try
        {
            gelezen[delen.Count - 1] = await LeesDeelAsync(delen[^1], gebruikt, ct).ConfigureAwait(false);
            var gebieden = new Stack<(int Van, int Tot)>([(0, delen.Count - 1)]);
            while (gebieden.TryPop(out var g))
            {
                // Hetzelfde bestand aan beide kanten: daartussen begint niets nieuws.
                if (g.Tot - g.Van < 2 || (gelezen[g.Van].Loopt is { } naam && naam == gelezen[g.Tot].Vervolg)) continue;
                var van = gelezen[g.Van];
                var volgende = KiesDeel(van, g.Van, g.Tot);
                var deel = await LeesDeelAsync(delen[volgende], gebruikt, ct).ConfigureAwait(false);
                if (deel.IsMidden && deel.Loopt == van.Loopt) deel = deel with { Rest = van.Rest - (volgende - g.Van) * deel.Hier };
                gelezen[volgende] = deel;
                gebieden.Push((volgende, g.Tot));
                gebieden.Push((g.Van, volgende));
            }
        }
        catch (Exception e) when (ArtikelNietGevonden.Is(e) || e is InvalidDataException or BestandBeschadigd or RarWachtwoordNodig) { }   // onvolledig: wat gelezen is klopt wel
        return gelezen.Values.SelectMany(d => d.Namen).ToList();
    }

    /// <summary>
    /// Het deel waar het lopende bestand volgens zijn grootte eindigt, en dus het volgende begint. Zo zijn er een paar artikelen
    /// per aflevering nodig in plaats van een paar per deel. Klopt de voorspelling niet, dan halveren.
    /// </summary>
    private static int KiesDeel(RarDeel begin, int van, int tot)
    {
        if (begin.Loopt is null) return van + 1;
        var verwacht = begin.Rest is > 0 and var rest && begin.Vol > 0 ? van + (rest + begin.Vol - 1) / begin.Vol : 0;
        if (verwacht == tot) verwacht--;            // net te ver door afronding
        return verwacht > van && verwacht < tot ? (int)verwacht : van + (tot - van) / 2;
    }

    private async Task<RarDeel> LeesDeelAsync(NzbBestand deel, string? wachtwoord, CancellationToken ct)
    {
        // Niet vooruitlezen: er wordt alleen naar de koppen gekeken.
        await using var volume = await NzbStream.OpenAsync(deel, bron(), vooruit: 0, ct: ct).ConfigureAwait(false);
        return await RarArchief.DeelAsync(volume, wachtwoord, ct).ConfigureAwait(false);
    }

    /// <summary>Eerst zonder wachtwoord; zijn de headers versleuteld, dan de kandidaten.</summary>
    private static async Task<(T Uitkomst, string? Wachtwoord)> MetWachtwoordAsync<T>(IReadOnlyList<string> kandidaten, Func<string?, Task<T>> lees)
    {
        try { return (await lees(null).ConfigureAwait(false), null); }
        catch (RarWachtwoordNodig) when (kandidaten.Count > 0)
        {
            return await ProbeerAsync(kandidaten, k => lees(k)).ConfigureAwait(false);
        }
    }

    [GeneratedRegex(@"(\.part\d+)?\.(rar|r\d{2,3})$", RegexOptions.IgnoreCase | RegexOptions.CultureInvariant)]
    private static partial Regex ReeksNaam();
}
