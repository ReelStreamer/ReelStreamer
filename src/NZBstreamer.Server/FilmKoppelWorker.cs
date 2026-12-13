using NZBstreamer.Core.Instellingen;
using NZBstreamer.Core.Metadata;
using NZBstreamer.Core.Spotnet;

namespace NZBstreamer.Server;

/// <summary>Zoekt rustig op de achtergrond welke film of serie bij elke spot hoort, nieuwste eerst.</summary>
public sealed class FilmKoppelWorker(SpotIndex index, InstellingenOpslag instellingen, Tmdb tmdb, ILogger<FilmKoppelWorker> logger) : BackgroundService
{
    private static readonly TimeSpan Rust = TimeSpan.FromMinutes(5), Adem = TimeSpan.FromMilliseconds(200);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        try
        {
            await Task.Delay(TimeSpan.FromMinutes(1), stoppingToken);        // eerst de app op gang laten komen
            var totaal = 0;
            while (!stoppingToken.IsCancellationRequested)
            {
                var wacht = Rust;
                try
                {
                    var spots = instellingen.LeesInstellingen().MetadataOfStandaard.Aan && tmdb.Ingesteld ? index.FilmsTeKoppelen(50) : [];
                    foreach (var (id, titel) in spots)
                    {
                        await index.KoppelAsync(tmdb, id, titel, stoppingToken);
                        await Task.Delay(Adem, stoppingToken);
                        if (++totaal % 1000 == 0) logger.LogInformation("Films gekoppeld: {Aantal} spots sinds de start", totaal);
                    }
                    if (spots.Count > 0) wacht = Adem;
                }
                catch (TmdbFout e) when (e.Status == System.Net.HttpStatusCode.Unauthorized) { wacht = TimeSpan.FromHours(1); }
                catch (Exception e) when (e is not OperationCanceledException || !stoppingToken.IsCancellationRequested)
                { logger.LogWarning("Films koppelen mislukt: {Soort}", e.GetType().Name); }     // nooit het adres loggen: daar staat de sleutel in
                await Task.Delay(wacht, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
    }
}
