using ReelStreamer.Core.Metadata;

namespace ReelStreamer.Server;

internal static class PlannerRoutes
{
    public static IServiceCollection AddPlanner(this IServiceCollection services, string data, bool automatisch)
    {
        var internet = new HttpClient { Timeout = TimeSpan.FromSeconds(15) };
        services.AddSingleton(new SteamWinkel(internet));
        services.AddSingleton(new GogWinkel(internet));
        services.AddSingleton(new MusicBrainz(internet));
        services.AddSingleton<Koppelaar>();
        services.AddSingleton<IAchtergrondTaak, SpotTaak>();
        services.AddSingleton<IAchtergrondTaak, FilmTaak>();
        services.AddSingleton<IAchtergrondTaak, SpelTaak>();
        services.AddSingleton<IAchtergrondTaak, MuziekTaak>();
        services.AddSingleton<IAchtergrondTaak, PakketTaak>();
        services.AddSingleton<IAchtergrondTaak, ControleTaak>();
        services.AddSingleton<IAchtergrondTaak, OpruimTaak>();
        services.AddSingleton<IAchtergrondTaak, RetentieTaak>();
        services.AddSingleton<IAchtergrondTaak, BlacklistTaak>();
        services.AddSingleton<IAchtergrondTaak, UpdateControleTaak>();
        services.AddSingleton<IAchtergrondTaak, BijwerkTaak>();
        services.AddSingleton(new PlannerOpslag(data));
        services.AddSingleton(sp => new Planner(sp.GetServices<IAchtergrondTaak>(), sp.GetRequiredService<PlannerOpslag>(), sp.GetRequiredService<ILogger<Planner>>(), automatisch));
        services.AddHostedService(sp => sp.GetRequiredService<Planner>());
        return services;
    }

    public static void MapPlannerRoutes(this WebApplication app)
    {
        // Onder /api/instellingen: alleen voor beheerders.
        app.MapGet("/api/instellingen/taken", (Planner planner) => Results.Ok(planner.Status()));
        app.MapPut("/api/instellingen/taken/{id}", (string id, TaakInstelling w, Planner planner, PlannerOpslag opslag) =>
        {
            if (planner.Zoek(id) is null) return Results.NotFound();
            if (w.VanUur is < 0 or > 23 || w.TotUur is < 0 or > 23) return Results.BadRequest(new Fouten(new() { ["uur"] = "Uur van 0 tot en met 23." }));
            opslag.Zet(id, w);
            return Results.NoContent();
        });
        app.MapPost("/api/instellingen/taken/{id}/start", (string id, Planner planner) => Doe(planner.Zoek(id), l => l.NuStarten()));
        app.MapPost("/api/instellingen/taken/{id}/stop", (string id, Planner planner) => Doe(planner.Zoek(id), l => l.Stop()));

        static IResult Doe(TaakLoop? lus, Action<TaakLoop> actie)
        {
            if (lus is null) return Results.NotFound();
            actie(lus);
            return Results.NoContent();
        }
    }
}
