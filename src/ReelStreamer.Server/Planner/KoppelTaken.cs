using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

/// <summary>Spots koppelen aan een bron. De database wordt pas geopend als er echt gewerkt of gekeken wordt.</summary>
public abstract class KoppelTaak(IServiceProvider diensten, int categorie) : IAchtergrondTaak
{
    private long? teGaan;
    private DateTime geteld;

    public abstract string Id { get; }
    public abstract string Naam { get; }
    public bool InPakketjes => true;
    protected SpotIndex Index => diensten.GetRequiredService<SpotIndex>();

    public long? TeGaan
    {
        get
        {
            if (DateTime.UtcNow - geteld > TimeSpan.FromMinutes(1)) (teGaan, geteld) = (Index.AantalTeKoppelen(categorie), DateTime.UtcNow);
            return teGaan;
        }
    }

    public abstract Task<int> RondeAsync(bool handmatig, CancellationToken ct);

    /// <summary>
    /// Zoekt de spots een voor een op. Hapert de bron, dan volgen nieuwe pogingen; houdt dat aan, dan telt wat wel lukte
    /// en stopt de ronde. Een spot die de bron nooit zal slikken wordt als niet gevonden bewaard, anders blokkeert hij de rij.
    /// </summary>
    protected async Task<int> WerkAfAsync(IReadOnlyList<(string MessageId, string Titel)> spots, Koppelaar koppelaar, TimeSpan tussen, CancellationToken ct)
    {
        var gedaan = 0;
        foreach (var (id, titel) in spots)
        {
            for (var poging = 0; ; poging++)
            {
                try { await koppelaar.KoppelAsync(Index, id, titel, categorie, ct); break; }
                catch (Exception e) when (!ct.IsCancellationRequested && Geweigerd(e))
                {
                    await Index.ZetFilmAsync(new SpotFilm(id, null), ct);
                    break;
                }
                catch (Exception e) when (!ct.IsCancellationRequested && e is HttpRequestException or SteamApiFout or OperationCanceledException)
                {
                    if (poging < Wachttijden.Length) await Task.Delay(Wachttijden[poging], ct);
                    else if (gedaan > 0) return gedaan;
                    else throw;
                }
            }
            gedaan++;
            await Task.Delay(tussen, ct);
        }
        return gedaan;
    }

    internal TimeSpan[] Wachttijden { get; set; } = [TimeSpan.FromSeconds(3), TimeSpan.FromSeconds(10), TimeSpan.FromSeconds(30)];

    private static bool Geweigerd(Exception e) =>
        (e as HttpRequestException)?.StatusCode is System.Net.HttpStatusCode.BadRequest or System.Net.HttpStatusCode.RequestUriTooLong;
}

public sealed class FilmTaak(IServiceProvider diensten, InstellingenOpslag instellingen) : KoppelTaak(diensten, 0)
{
    private readonly IServiceProvider diensten = diensten;
    public override string Id => "films";
    public override string Naam => "Films en series koppelen (TMDB)";

    public override async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        var tmdb = diensten.GetRequiredService<Tmdb>();
        if (!instellingen.LeesInstellingen().MetadataOfStandaard.Aan || !tmdb.Ingesteld) return 0;
        var spots = Index.FilmsTeKoppelen(50);
        // Vier tegelijk blijft ruim onder de grens van TMDB; bekende titels komen uit de cache en wachten niet.
        await Parallel.ForEachAsync(spots, new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = ct },
            async (spot, stop) => await Index.KoppelAsync(tmdb, spot.MessageId, spot.Titel, stop));
        return spots.Count;
    }
}

public sealed class SpelTaak(IServiceProvider diensten, Koppelaar koppelaar) : KoppelTaak(diensten, 2)
{
    public override string Id => "games";
    public override string Naam => "Games koppelen (Steam en GOG)";

    // Steam staat ongeveer 200 aanvragen per 5 minuten toe.
    public override Task<int> RondeAsync(bool handmatig, CancellationToken ct) =>
        WerkAfAsync(Index.TeKoppelen(categorie: 2, 20), koppelaar, TimeSpan.FromSeconds(2), ct);
}

public sealed class MuziekTaak(IServiceProvider diensten, Koppelaar koppelaar) : KoppelTaak(diensten, 1)
{
    public override string Id => "muziek";
    public override string Naam => "Muziek koppelen (MusicBrainz)";

    public override Task<int> RondeAsync(bool handmatig, CancellationToken ct) =>     // het tempo bewaakt MusicBrainz zelf
        WerkAfAsync(Index.TeKoppelen(categorie: 1, 20), koppelaar, TimeSpan.Zero, ct);
}
