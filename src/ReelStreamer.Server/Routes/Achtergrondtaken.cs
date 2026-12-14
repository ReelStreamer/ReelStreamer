using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

/// <summary>Eenmalig werk bij het starten; alles wat herhaald wordt zit in de planner.</summary>
internal static class Achtergrondtaken
{
    public static void MapAchtergrondtaken(this WebApplication app)
    {
        // Totalen van de overzichten klaarzetten (alle spots tellen duurt seconden), kort na het opstarten.
        if (app.Configuration.GetValue("SpotSyncMinuten", 1) > 0)
            app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
            {
                try
                {
                    await Task.Delay(TimeSpan.FromSeconds(3), app.Lifetime.ApplicationStopping);
                    app.Services.GetRequiredService<SpotIndex>().VoorverwarmOverzichten();
                }
                catch (OperationCanceledException) { }
                catch (Exception e) when (e is Microsoft.Data.Sqlite.SqliteException or ObjectDisposedException)
                { app.Logger.LogWarning("Overzichten vooraf tellen is niet gelukt ({Fout})", e.GetType().Name); }
            }));
    }
}
