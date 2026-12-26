using System.Net.Sockets;
using System.Security.Authentication;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Rar;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Core.Spotnet;

/// <summary>
/// Leest welke afleveringen er in een seizoenspakket zitten en bewaart alleen de namen. Er wordt niets gedownload; ook de NZB
/// blijft niet staan (bij duizenden pakketten is dat gigabytes, en de nachtelijke controle zou ze allemaal nalopen).
/// </summary>
public sealed class PakketLezer(SpotIndex index, SpotVoorlader voorlader, StreamSessies sessies, BekendeWachtwoorden bekend, Func<IArtikelBron> bron)
{
    public const int Tegelijk = 8;       // per pakket steeds één verbinding

    /// <summary>Leest de pakketten; een fout van de newsserver zelf stopt de rest en komt hieruit.</summary>
    public Task LeesAsync(IEnumerable<AfleveringSpot> pakketten, CancellationToken ct) =>
        Parallel.ForEachAsync(pakketten, new ParallelOptions { MaxDegreeOfParallelism = Tegelijk, CancellationToken = ct }, async (p, stop) => await LeesAsync(p, stop).ConfigureAwait(false));

    private async Task LeesAsync(AfleveringSpot pakket, CancellationToken ct)
    {
        try
        {
            await index.ZetPakketAsync(pakket.MessageId, SerieKeuze.Bruikbaar(await NamenAsync(pakket.MessageId, ct).ConfigureAwait(false), pakket.Titel), ct).ConfigureAwait(false);
        }
        catch (Exception e) when (e is GeenVideo) { await index.ZetPakketAsync(pakket.MessageId, [], ct).ConfigureAwait(false); }
        catch (Exception e) when (!ct.IsCancellationRequested)
        {
            // Wat er ook misgaat, het pakket telt als geprobeerd: anders loopt elke ronde op hetzelfde pakket vast.
            // Later nog eens, een reactie kan een ontbrekend wachtwoord alsnog geven.
            await index.PakketMisluktAsync(pakket.MessageId, ct).ConfigureAwait(false);
            if (IsStoring(e)) throw;
        }
    }

    // De newsserver zelf doet het niet: dan heeft de rest van de ronde ook geen zin. Een ontbrekend of kapot artikel is geen storing.
    private static bool IsStoring(Exception e) => !ArtikelNietGevonden.Is(e) && e is not BestandBeschadigd &&
        e is NntpFout or IOException or SocketException or AuthenticationException or OperationCanceledException;

    private async Task<IEnumerable<string>> NamenAsync(string messageId, CancellationToken ct)
    {
        if (await voorlader.DetailAsync(messageId, ct).ConfigureAwait(false) is not { Nzb.Count: > 0 } spot) return [];
        var (id, nzb) = NzbOpslag.Ontleed(await SpotDetail.LeesBinairAsync(bron(), spot.Nzb, gecomprimeerd: true, NzbOpslag.MaxGrootte, ct).ConfigureAwait(false));
        var namen = nzb.Bestanden.Select(b => b.Bestandsnaam).ToList();
        if (SpotIndex.HeeftUitvoerbaar(namen))
        {
            await index.VerbergAsync(messageId, "uitvoerbaar bestand", ct).ConfigureAwait(false);
            return [];
        }
        if (namen.Any(NzbOpslag.IsVideo)) return namen;
        await index.ZetNzbSpotAsync(id, messageId, ct).ConfigureAwait(false);       // de wachtwoorden worden via de NZB gevonden
        return (await sessies.InhoudAsync(nzb, null, ct, voorlader.WachtwoordTekst(id), bekend.Voor(id), bekend.Max).ConfigureAwait(false)).Select(n => n.Naam);
    }
}
