using System.Collections.Concurrent;
using System.Security.Cryptography;
using ReelStreamer.Core.Nntp;

namespace ReelStreamer.Plugins.SpotToevoegen;

public sealed record TaakStatus(string Fase, int Gedaan, int Totaal, string Melding, bool Klaar);

public sealed record Opdracht(SpotInvoer Spot, PlaatsServer Server, IReadOnlyList<FileInfo> Bestanden, byte[]? Nzb,
    SpotAfbeelding? Afbeelding, int Par2Procent, string Werkmap, double MaxUploadMBs, bool Inpakken);

/// <summary>Eén publicatie tegelijk, op de achtergrond: herstelbestanden, bestanden uploaden, spot plaatsen.</summary>
public sealed class Publicatie(string dataMap)
{
    private readonly SemaphoreSlim slot = new(1, 1);
    private readonly ConcurrentDictionary<string, TaakStatus> taken = new();

    public TaakStatus? Status(string id) => taken.GetValueOrDefault(id);
    public bool Reserveer() => slot.Wait(0);
    public void GeefVrij() => slot.Release();

    /// <summary>Alleen na een geslaagde <see cref="Reserveer"/>; ruimt de werkmap op.</summary>
    public string Start(Opdracht o)
    {
        var id = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(12));
        taken[id] = new("voorbereiden", 0, 0, "", false);
        _ = Task.Run(() => VoerUitAsync(id, o));
        return id;
    }

    private async Task VoerUitAsync(string id, Opdracht o)
    {
        void Meld(string fase, int gedaan = 0, int totaal = 0, string melding = "", bool klaar = false) => taken[id] = new(fase, gedaan, totaal, melding, klaar);
        using var limiet = new CancellationTokenSource(TimeSpan.FromHours(72));
        try
        {
            var snelheid = new Snelheidslimiet();
            snelheid.Stel(0, o.MaxUploadMBs);
            var nzb = o.Nzb;
            if (nzb is null)
            {
                var map = Path.Combine(o.Werkmap, "bestanden");
                var bestanden = o.Bestanden;
                if (o.Inpakken)
                {
                    Meld("inpakken");
                    (map, bestanden) = await Inpakker.PakInAsync(o.Werkmap, bestanden, limiet.Token);
                }
                Meld("herstelbestanden maken");
                var alles = await Par2Maker.MaakAsync(map, bestanden, o.Par2Procent, limiet.Token);
                var maker = new BestandArtikelen(o.Spot.Afzender);
                var totaal = maker.AantalDelen(alles);
                var gedaan = 0;
                await NntpPlaatser.PlaatsAsync(o.Server, maker.Maak(alles), snelheid, () => Meld("uploaden", ++gedaan, totaal), limiet.Token);
                nzb = maker.Nzb;
            }
            Meld("spot plaatsen");
            using var sleutel = SpotSleutel.Laad(dataMap);
            var grootte = SpotInvoer.NzbGrootte(nzb) ?? throw new IOException("De gemaakte NZB is te groot voor een spot.");
            var artikelen = SpotArtikelen.Maak(sleutel, o.Spot, nzb, grootte, DateTimeOffset.UtcNow, o.Afbeelding);
            await NntpPlaatser.PlaatsAsync(o.Server, artikelen, snelheid, null, limiet.Token);
            Meld("klaar", melding: $"Geplaatst: <{artikelen[^1].MessageId}>", klaar: true);
        }
        catch (Exception e)
        {
            Meld("mislukt", melding: e is IOException ? e.Message : "Publiceren is niet bevestigd. Controleer Spotnet voordat je opnieuw probeert.", klaar: true);
        }
        finally
        {
            try { Directory.Delete(o.Werkmap, true); } catch (IOException) { }
            slot.Release();
        }
    }
}
