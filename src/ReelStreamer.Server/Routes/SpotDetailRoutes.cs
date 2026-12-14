using System.Text.Json;
using System.Text.Json.Serialization;
using System.Diagnostics;
using System.Net;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Plugins;
using ReelStreamer.Core.Rar;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Core.Streamen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Server;

namespace ReelStreamer.Server;

internal static class SpotDetailRoutes
{
    public static void MapSpotDetailRoutes(this WebApplication app)
    {
        // Detail (2.3): volledige spot van de newsserver. NZB → in de NZB-opslag (dan werken speler en downloaden meteen).
        var spot = app.MapGroup("/api/spots/{messageId}");
        spot.MapGet("", async (string messageId, Verbindingen verbindingen, SpotVoorlader voorlader, CancellationToken ct) =>
        {
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            try { return await voorlader.DetailAsync(messageId, ct) is { } s ? Results.Ok(s) : Results.NotFound(); }
            catch (ArtikelNietGevonden) { return Results.NotFound(); }
            catch (ArgumentException) { return Results.NotFound(); }
            catch (NntpFout e) { return Results.Json(new Melding($"Newsserver: {e.Message}"), ServerJson.Default.Melding, statusCode: 502); }
        });
        spot.MapGet("/nfo", async (string messageId, Verbindingen verbindingen, SpotVoorlader voorlader, CancellationToken ct) =>
        {
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            try { return Results.Text(await voorlader.RuweNfoAsync(messageId, ct), "text/plain; charset=utf-8"); }
            catch (ArtikelNietGevonden) { return Results.NotFound(); }
            catch (ArtikelTeGrootException e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 413); }
            catch (ArgumentException) { return Results.NotFound(); }
            catch (Exception e) when (e is NntpFout or IOException or System.Net.Sockets.SocketException or System.Security.Authentication.AuthenticationException) { return Results.Json(new Melding($"Newsserver: {e.Message}"), ServerJson.Default.Melding, statusCode: 502); }
        });
        spot.MapPost("/nzb", async (string messageId, Verbindingen verbindingen, NzbOpslag opslag, SpotVoorlader voorlader, SpotIndex index, CancellationToken ct) =>
        {
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            try
            {
                var (uitslag, id, nzb) = await SpotNzb.HaalAsync(voorlader, verbindingen.Sync, opslag, index, messageId, ct);
                return uitslag switch
                {
                    SpotNzbUitslag.Geen => Results.NotFound(),
                    SpotNzbUitslag.Uitvoerbaar => Results.Json(new Melding("Deze spot bevat een programma (.exe e.d.) en is verborgen: vrijwel zeker malware."), ServerJson.Default.Melding, statusCode: 422),
                    _ => Results.Ok(NzbInfo.Van(id!, nzb!)),
                };
            }
            catch (ArtikelNietGevonden) { return Results.Json(new Melding("De NZB van deze spot staat niet meer op de newsserver."), ServerJson.Default.Melding, statusCode: 404); }
            catch (Exception e) when (e is InvalidDataException or NzbFout) { return Results.Json(new Melding($"NZB van de spot is onleesbaar: {e.Message}"), ServerJson.Default.Melding, statusCode: 502); }
            catch (NntpFout e) { return Results.Json(new Melding($"Newsserver: {e.Message}"), ServerJson.Default.Melding, statusCode: 502); }
            // Weggevallen verbinding of tijdslimiet: een melding in plaats van een kale serverfout.
            catch (Exception e) when (e is IOException or System.Net.Sockets.SocketException || e is OperationCanceledException && !ct.IsCancellationRequested)
            { return Results.Json(new Melding("De verbinding met de newsserver viel weg. Probeer het opnieuw."), ServerJson.Default.Melding, statusCode: 502); }
        });
        // Afbeelding uit de cache (data/afbeeldingen); ?breedte=200|400 = verkleind (poster). Inhoud per message-id verandert nooit.
        spot.MapGet("/afbeelding", async (string messageId, int? breedte, HttpContext ctx, Verbindingen verbindingen, AfbeeldingCache cache, CancellationToken ct) =>
        {
            if (!verbindingen.Ingesteld) return Results.StatusCode(503);
            try
            {
                if (await cache.HaalAsync(messageId, breedte, ct) is not { } a) return Results.NotFound();
                ctx.Response.Headers.CacheControl = "public, max-age=604800, immutable";
                return Results.File(a.Pad, a.Type);
            }
            catch (Exception e) when (e is NntpFout or IOException or System.Net.Sockets.SocketException) { return Results.StatusCode(502); }
        });
        // Reacties: koppen staan al in de database (sync); ontbrekende teksten nu ophalen (max 50 per keer, 4 tegelijk) en bewaren.
        spot.MapGet("/reacties", async (string messageId, SpotIndex index, Verbindingen verbindingen, CancellationToken ct) =>
        {
            var lijst = index.Reacties(messageId);
            var open = lijst.Where(r => r.Tekst is null).TakeLast(50).ToList();
            if (open.Count > 0 && verbindingen.Ingesteld)
            {
                var gevuld = new System.Collections.Concurrent.ConcurrentDictionary<string, Reactie>();
                try
                {
                    await Parallel.ForEachAsync(open, new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = ct }, async (r, c) =>
                    {
                        var v = await SpotReacties.VulAanAsync(verbindingen.Overzicht, verbindingen.Sync, r, c);
                        await index.ZetReactieAsync(v, c);
                        gevuld[v.MessageId] = v;
                    });
                }
                catch (Exception e) when (e is NntpFout or IOException) { }      // wat lukte is bewaard; de rest volgende keer
                lijst = lijst.Select(r => gevuld.GetValueOrDefault(r.MessageId, r)).ToList();
            }
            return Results.Ok(lijst.Where(r => r.Tekst is not "").ToList());     // "" = niet meer op de server
        });
        app.MapPost("/api/spots/sync",(SpotSync sync, Verbindingen verbindingen) =>
        {
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            _ = Task.Run(() => sync.RondeAsync());
            return Results.Accepted("/api/spots/sync", sync.Status);
        });
    }
}
