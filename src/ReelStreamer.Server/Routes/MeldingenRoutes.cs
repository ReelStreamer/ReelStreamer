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

internal static class MeldingenRoutes
{
    public static void MapMeldingenRoutes(this WebApplication app)
    {
        app.MapGet("/api/verbruik/totalen", (string? per, VerbruikOpslag v) => Results.Ok(v.Totalen(per is "week" or "maand" ? per : "dag")));
        app.MapGet("/api/verbruik/live", (HttpContext ctx, VerbruikOpslag v) =>
        {
            ctx.Response.Headers.CacheControl = "no-store";
            return Results.Json(v.LeesLive(), ServerJson.Default.LiveVerbruik);
        });
        app.MapGet("/api/verbruik/streams", (HttpContext ctx, StreamVerkeer verkeer, SpotIndex index) =>
        {
            ctx.Response.Headers.CacheControl = "no-store";
            var stand = verkeer.Lees();
            return Results.Json(new LiveStreams(Environment.TickCount64, [.. stand.Select(s =>
                new LiveStream(s.Id, index.SpotVanNzb(s.Id) is { } spot ? index.TitelVan(spot)?.Titel ?? "" : "", s.Ontvangen, s.Verzonden, s.Begin))]), ServerJson.Default.LiveStreams);
        });
        app.MapGet("/api/verbruik", (int? pagina, int? perPagina, VerbruikOpslag v) => Results.Ok(v.Pagina(Math.Clamp(pagina ?? 1,1,100000),Math.Clamp(perPagina ?? 50,1,200))));
        app.MapGet("/api/logboek", (string? niveau,string? zoek,int? aantal,int? minuten,VerbruikOpslag v) => Results.Ok(v.Logs(niveau,zoek,Math.Clamp(aantal ?? 200,1,1000),minuten)));
        app.MapGet("/api/logboek/bestand", (string? niveau,string? zoek,int? aantal,int? minuten,VerbruikOpslag v) => Results.Text(string.Join(Environment.NewLine,v.Logs(niveau,zoek,Math.Clamp(aantal ?? 1000,1,1000),minuten).Select(x=>$"{DateTimeOffset.FromUnixTimeMilliseconds(x.Tijd):O} [{x.Niveau}] {x.Bron}: {x.Tekst}")),"text/plain; charset=utf-8"));

        long MeldingenGebruiker(HttpContext ctx, GebruikersOpslag users) => users.AccountsAan
            ? ((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id : 0;
        app.MapGet("/api/meldingen", (HttpContext ctx, GebruikersOpslag users, MeldingenOpslag opslag, int? pagina, int? perPagina, string? soort, bool? gelezen, string? zoek, DateTimeOffset? vanaf, DateTimeOffset? tot) =>
            opslag.Lees(MeldingenGebruiker(ctx, users), Math.Clamp(pagina ?? 1, 1, 100000), Math.Clamp(perPagina ?? 25, 1, 100), soort, gelezen, zoek, vanaf, tot));
        app.MapPut("/api/meldingen/gelezen", (MeldingenWijziging w, HttpContext ctx, GebruikersOpslag users, MeldingenOpslag opslag) => { opslag.Markeer(MeldingenGebruiker(ctx, users), w.Ids, w.Gelezen); return Results.NoContent(); });
        app.MapPut("/api/meldingen/status", (MeldingenStatusWijziging w, HttpContext ctx, GebruikersOpslag users, MeldingenOpslag opslag) => { opslag.Markeer(MeldingenGebruiker(ctx, users), w.Ids, w.Gelezen); return Results.NoContent(); });
        app.MapPut("/api/meldingen/gelezen/alles", (HttpContext ctx, GebruikersOpslag users, MeldingenOpslag opslag) => { opslag.Markeer(MeldingenGebruiker(ctx, users), null, true); return Results.NoContent(); });
        app.MapDelete("/api/meldingen/gelezen", (HttpContext ctx, GebruikersOpslag users, MeldingenOpslag opslag) => { opslag.WisGelezen(MeldingenGebruiker(ctx, users)); return Results.NoContent(); });
        app.MapDelete("/api/meldingen/{id:long}", (long id, HttpContext ctx, GebruikersOpslag users, MeldingenOpslag opslag) => opslag.Verwijder(MeldingenGebruiker(ctx, users), id) ? Results.NoContent() : Results.NotFound());
        app.MapPost("/api/meldingen/test", (HttpContext ctx, GebruikersOpslag users, MeldingenOpslag opslag) => Results.Ok(new { id = opslag.VoegToe(new MeldingAanmaken(MeldingenGebruiker(ctx, users), "test", "Testmelding", "Meldingen werken.", Ernst: "info")) }));
        app.MapGet("/api/meldingen/stroom", async (HttpContext ctx, GebruikersOpslag users, MeldingenOpslag opslag, ServerUpdateBeheer updates) =>
        {
            ctx.Response.ContentType = "text/event-stream"; ctx.Response.Headers.CacheControl = "no-cache";
            string? vorige = null; string? vorigeUpdate = null;
            try
            {
                while (!ctx.RequestAborted.IsCancellationRequested)
                {
                    var pagina = opslag.Lees(MeldingenGebruiker(ctx, users), 1, 50, null, null, null);
                    var json = JsonSerializer.Serialize(pagina, ServerJson.Default.MeldingenPagina);
                    if (!string.Equals(json, vorige, StringComparison.Ordinal))
                    { await ctx.Response.WriteAsync("event: meldingen\ndata: " + json + "\n\n", ctx.RequestAborted); await ctx.Response.Body.FlushAsync(ctx.RequestAborted); vorige = json; }
                    var update = updates.Status;
                    if (update.Fase == "herstart-binnenkort")
                    {
                        var updateJson = JsonSerializer.Serialize(update, ServerJson.Default.ServerUpdateStatus);
                        if (!string.Equals(updateJson, vorigeUpdate, StringComparison.Ordinal))
                        { await ctx.Response.WriteAsync("event: server-update\ndata: " + updateJson + "\n\n", ctx.RequestAborted); await ctx.Response.Body.FlushAsync(ctx.RequestAborted); vorigeUpdate = updateJson; }
                    }
                    await Task.Delay(TimeSpan.FromSeconds(15), ctx.RequestAborted);
                }
            }
            catch (OperationCanceledException) { }
        });
    }
}
