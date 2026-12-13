using System.Text.Json.Serialization;
using NZBstreamer.Core.Downloaden;
using NZBstreamer.Core.Instellingen;

namespace NZBstreamer.Server;

[JsonSourceGenerationOptions(System.Text.Json.JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(OpruimInstellingen))]
[JsonSerializable(typeof(Melding))]
internal sealed partial class OpruimJson : JsonSerializerContext;

/// <summary>Kijkt elke vijf minuten of de downloadschijf te vol is.</summary>
public sealed class OpruimWorker(Opruimer opruimer, InstellingenOpslag instellingen, ILogger<OpruimWorker> logger) : BackgroundService
{
    public void Ruim(long nodig = 0)
    {
        try
        {
            var i = instellingen.LeesInstellingen().OpruimenOfStandaard;
            foreach (var id in opruimer.RuimOud(i.BewaarUren, DateTimeOffset.UtcNow))
                logger.LogWarning("Bewaartijd voorbij: download {Download} is automatisch gewist", id);
            foreach (var id in opruimer.Ruim(i.VanafProcent, nodig))
                logger.LogWarning("Schijf te vol: download {Download} is automatisch gewist", id);
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { logger.LogWarning(e, "Automatisch opruimen is mislukt"); }
    }

    /// <summary>Even wachten: de browser laat de stream pas na het sluiten los, en misschien opent hij hem meteen weer.</summary>
    public void SpelerGesloten(string id)
    {
        if (!instellingen.LeesInstellingen().OpruimenOfStandaard.WisBijSluiten) return;
        _ = Task.Run(async () =>
        {
            await Task.Delay(TimeSpan.FromSeconds(30));
            try
            {
                if (opruimer.RuimGesloten(id)) logger.LogInformation("Speler gesloten: download {Download} is gewist", id);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { logger.LogWarning(e, "Wissen na sluiten is mislukt"); }
        });
    }

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var klok = new PeriodicTimer(TimeSpan.FromMinutes(5));
        while (await klok.WaitForNextTickAsync(stoppingToken)) Ruim();
    }
}

public static class OpruimRoutes
{
    public static IServiceCollection AddOpruimen(this IServiceCollection services)
    {
        services.AddSingleton<DownloadGebruik>(_ => new DownloadGebruik());
        services.AddSingleton(sp => new Opruimer(sp.GetRequiredService<DownloadBeheer>(), sp.GetRequiredService<DownloadGebruik>()));
        services.AddSingleton<OpruimWorker>();
        services.AddHostedService(sp => sp.GetRequiredService<OpruimWorker>());
        return services;
    }

    /// <summary>Telt lezers per download (afspelen, los bestand, zip); daarna pas de routes.</summary>
    public static void UseDownloadGebruik(this WebApplication app)
        => app.Use(async (ctx, next) =>
        {
            var delen = (ctx.Request.Path.Value ?? "").Split('/', StringSplitOptions.RemoveEmptyEntries);
            var id = delen is ["api", "download", var a, "stream" or "zip" or "bestanden", ..] ? a
                : delen is ["api", "kern", "download", var b, "bestand", ..] ? b : null;
            if (id is null) { await next(); return; }
            var gebruik = ctx.RequestServices.GetRequiredService<DownloadGebruik>();
            gebruik.Start(id);
            try { await next(); }
            finally { gebruik.Stop(id); }
        });

    public static void MapOpruimen(this WebApplication app)
    {
        app.MapPost("/api/download/{id}/gesloten", (string id, OpruimWorker worker) =>
        {
            worker.SpelerGesloten(id);
            return Results.NoContent();
        });
        app.MapGet("/api/instellingen/opruimen", (InstellingenOpslag opslag) =>
            Results.Json(opslag.LeesInstellingen().OpruimenOfStandaard, OpruimJson.Default.OpruimInstellingen));
        app.MapPut("/api/instellingen/opruimen", async (HttpRequest req, InstellingenOpslag opslag, OpruimWorker worker) =>
        {
            var w = req.HasJsonContentType() ? await req.ReadFromJsonAsync(OpruimJson.Default.OpruimInstellingen) : null;
            if (w is null || !(w.VanafProcent == 0 || w.VanafProcent is >= 50 and <= 99) || w.BewaarUren is < 0 or > 8760)
                return Results.Json(new Melding("Vul 0 (uit) of een percentage van 50 tot 99 in, en bewaar hoogstens 365 dagen."), OpruimJson.Default.Melding, statusCode: 400);
            opslag.Bewaar(opslag.LeesInstellingen() with { Opruimen = w }, opslag.LeesGeheimen());
            worker.Ruim();
            return Results.Json(w, OpruimJson.Default.OpruimInstellingen);
        });
    }
}
