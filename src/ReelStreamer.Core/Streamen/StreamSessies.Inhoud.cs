using System.Text.RegularExpressions;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Rar;

namespace ReelStreamer.Core.Streamen;

public sealed partial class StreamSessies
{
    /// <summary>Zoveel delen tegelijk: vlot, maar er blijven verbindingen over voor wie aan het kijken is.</summary>
    private const int DelenTegelijk = 6;

    /// <summary>Wat zit er in het RAR-archief? Wachtwoorden in dezelfde volgorde als bij afspelen.</summary>
    public async Task<IReadOnlyList<RarNaam>> InhoudAsync(NzbDocument nzb, string? wachtwoord, CancellationToken ct, string? beschrijving = null,
        IEnumerable<string>? bekend = null, int max = WachtwoordKandidaten.Maximum)
    {
        var delen = nzb.Bestanden.Where(b => IsRarVolume(b.Bestandsnaam)).ToList();     // al gesorteerd (NzbDocument.Sorteer)
        if (delen.Count == 0) throw new GeenVideo("Geen RAR-archief in deze NZB.");
        var kandidaten = WachtwoordKandidaten.MaakTot(max, [wachtwoord, WachtwoordUit(nzb)], WachtwoordKandidaten.UitTekst(beschrijving), bekend ?? []);
        var (eerste, gebruikt) = await MetWachtwoordAsync(kandidaten, k => NamenVanAsync(delen[0], k, ct)).ConfigureAwait(false);

        // Meerdere archieven door elkaar kan de speler niet openen; noem dan alleen wat in het eerste deel staat.
        if (delen.Count == 1 || delen.Select(d => ReeksNaam().Replace(d.Bestandsnaam, "")).Distinct(StringComparer.OrdinalIgnoreCase).Count() > 1)
            return eerste;

        // Latere bestanden (de rest van een seizoen of album) staan alleen in de volgende delen. Van elk deel is het begin
        // genoeg: loopt een bestand door in het volgende deel, dan staat er verder niets nieuws in.
        var namen = new IReadOnlyList<RarNaam>[delen.Count];
        namen[0] = eerste;
        try
        {
            await Parallel.ForEachAsync(Enumerable.Range(1, delen.Count - 1), new ParallelOptions { MaxDegreeOfParallelism = DelenTegelijk, CancellationToken = ct },
                async (i, stop) => namen[i] = await NamenVanAsync(delen[i], gebruikt, stop).ConfigureAwait(false)).ConfigureAwait(false);
        }
        catch (Exception e) when (e is IOException or InvalidDataException or NntpFout or RarWachtwoordNodig) { return eerste; }   // onvolledig
        return namen.SelectMany(n => n).ToList();
    }

    private async Task<IReadOnlyList<RarNaam>> NamenVanAsync(NzbBestand deel, string? wachtwoord, CancellationToken ct)
    {
        // Niet vooruitlezen: er wordt alleen naar de koppen gekeken.
        await using var volume = await NzbStream.OpenAsync(deel, bron(), vooruit: 0, ct: ct).ConfigureAwait(false);
        return await RarArchief.NamenAsync(volume, wachtwoord, ct).ConfigureAwait(false);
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
