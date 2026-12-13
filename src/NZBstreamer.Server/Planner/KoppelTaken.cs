using NZBstreamer.Core.Instellingen;
using NZBstreamer.Core.Metadata;
using NZBstreamer.Core.Spotnet;

namespace NZBstreamer.Server;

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

    public override async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        var spots = Index.TeKoppelen(categorie: 2, 20);
        foreach (var (id, titel) in spots)
        {
            await koppelaar.KoppelAsync(Index, id, titel, 2, ct);
            await Task.Delay(TimeSpan.FromSeconds(2), ct);      // Steam staat ongeveer 200 aanvragen per 5 minuten toe
        }
        return spots.Count;
    }
}

public sealed class MuziekTaak(IServiceProvider diensten, Koppelaar koppelaar) : KoppelTaak(diensten, 1)
{
    public override string Id => "muziek";
    public override string Naam => "Muziek koppelen (MusicBrainz)";

    public override async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        var spots = Index.TeKoppelen(categorie: 1, 20);
        foreach (var (id, titel) in spots) await koppelaar.KoppelAsync(Index, id, titel, 1, ct);
        return spots.Count;
    }
}
