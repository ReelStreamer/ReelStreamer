using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Plugins;

namespace ReelStreamer.Server;

public sealed record PluginAutomatisch(bool Aan);

/// <summary>Pluginbeheer: bijwerken met de meegeleverde pakketten (alleen voor de beheerder, zie ToegangMiddleware).</summary>
internal static class PluginUpdateRoutes
{
    public static void MapPluginUpdates(this WebApplication app)
    {
        app.MapGet("/api/plugins/updates", (PluginUpdates updates) => updates.Lijst());
        app.MapGet("/api/plugins/beschikbaar", (PluginUpdates updates) => updates.Beschikbaar());
        app.MapPost("/api/plugins/{id}/bijwerken", async (string id, PluginUpdates updates, PluginInstellingen pluginInstellingen, InstellingenOpslag instellingen, CancellationToken ct) =>
        {
            try
            {
                if (await updates.BijwerkenAsync(id, ct: ct) is not { } installatie) return Results.NotFound();
                BeheerRoutes.NeemOudeSabnzbdOver(installatie.Plugin, pluginInstellingen, instellingen);
                return Results.Ok(installatie);
            }
            catch (PluginPakketFout e) { return Results.BadRequest(new Melding(e.Message)); }
        });
        app.MapPut("/api/plugins/{id}/automatisch", (string id, PluginAutomatisch keuze, PluginUpdates updates) =>
        {
            if (!PluginPakket.GeldigId(id)) return Results.NotFound();
            updates.ZetAutomatisch(id, keuze.Aan);
            return Results.NoContent();
        });
    }
}
