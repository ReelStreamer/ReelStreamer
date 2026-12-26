namespace ReelStreamer.Core.Rar;

/// <summary>Wat het begin van één volume vertelt, zonder in andere volumes te lezen.</summary>
/// <param name="Namen">Bestanden die in dit volume beginnen.</param>
/// <param name="Vervolg">Bestand dat in een vorig volume begon en hier doorgaat.</param>
/// <param name="Loopt">Bestand dat in het volgende volume verdergaat.</param>
/// <param name="Hier">Hoeveel daarvan in dit volume staat.</param>
/// <param name="Vol">Waar de bestandsdata in dit volume ophoudt; daarna komen hooguit herstelgegevens.</param>
/// <param name="Rest">Hoeveel daarvan nog volgt; null als dat niet te zeggen is.</param>
public sealed record RarDeel(IReadOnlyList<RarNaam> Namen, string? Vervolg = null, string? Loopt = null, long Hier = 0, long Vol = 0, long? Rest = null)
{
    /// <summary>Er staat alleen een stuk van één doorlopend bestand in.</summary>
    public bool IsMidden => Loopt is not null && Loopt == Vervolg && Namen.Count == 0;
}

public static partial class RarArchief
{
    private const int MaxNamen = 500;

    /// <summary>
    /// Alleen de bestandsnamen uit het eerste volume: leest niet door in de volgende delen, dus er hoeven maar een paar
    /// artikelen opgehaald te worden. Stopt bij het eerste bestand dat in een volgend volume doorloopt.
    /// </summary>
    public static async Task<IReadOnlyList<RarNaam>> NamenAsync(Stream volume, string? wachtwoord, CancellationToken ct = default) =>
        (await DeelAsync(volume, wachtwoord, ct).ConfigureAwait(false)).Namen;

    public static async Task<RarDeel> DeelAsync(Stream volume, string? wachtwoord, CancellationToken ct = default)
    {
        var namen = new List<RarNaam>();
        string? vervolg = null;
        var slot = RarStream.SlotVoor(volume);
        await slot.WaitAsync(ct).ConfigureAwait(false);
        try
        {
            volume.Seek(0, SeekOrigin.Begin);
            var versie = await RarHeaders.LeesVersieAsync(volume, ct).ConfigureAwait(false);
            byte[]? headerSleutel = null;
            var rar4Versleuteld = false;
            while (namen.Count < MaxNamen && volume.Position < volume.Length)
            {
                var blok = rar4Versleuteld
                    ? await RarHeaders.LeesVersleuteldRar4Async(volume, wachtwoord!, ct).ConfigureAwait(false)
                    : await RarHeaders.LeesBlokAsync(volume, versie, headerSleutel, ct).ConfigureAwait(false);
                if (blok.Soort == RarBlokSoort.Einde) break;
                if (blok.HeadersVersleuteld)
                {
                    if (string.IsNullOrEmpty(wachtwoord)) throw new RarWachtwoordNodig(HeadersMelding);
                    rar4Versleuteld = true;
                }
                if (blok.Soort == RarBlokSoort.Versleuteling)
                {
                    if (headerSleutel is not null) throw new InvalidDataException("Onverwachte versleutelingsheader in het RAR-volume.");
                    if (string.IsNullOrEmpty(wachtwoord))
                        throw new RarWachtwoordNodig("Dit RAR-archief heeft versleutelde headers en vereist een wachtwoord.");
                    headerSleutel = RarSleutel.Afleiden(wachtwoord, blok.Crypto!);
                    continue;
                }
                if (blok.Soort == RarBlokSoort.Bestand && blok.SplitVoor) vervolg ??= blok.Naam;
                if (blok.Soort == RarBlokSoort.Bestand && !blok.SplitVoor && blok.Naam is { Length: > 0 } naam)
                    namen.Add(new RarNaam(naam, blok.Grootte, blok.Versleuteld));
                if (blok.Soort == RarBlokSoort.Bestand && blok.SplitNa)
                    return new(namen, vervolg, blok.Naam, blok.DataLengte, volume.Position + blok.DataLengte, blok.SplitVoor ? null : blok.Grootte - blok.DataLengte);
                if (blok.DataLengte > 0)
                {
                    if (blok.DataLengte > volume.Length - volume.Position) break;
                    volume.Seek(blok.DataLengte, SeekOrigin.Current);
                }
            }
        }
        catch (EndOfStreamException fout) when (namen.Count == 0)
        {
            throw new InvalidDataException("Het eerste RAR-volume is afgekapt.", fout);
        }
        catch (EndOfStreamException) { }
        finally { slot.Release(); }
        return new(namen, vervolg);
    }
}
