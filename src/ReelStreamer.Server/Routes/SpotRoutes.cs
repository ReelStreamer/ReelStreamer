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

internal static class SpotRoutes
{
    public static void MapSpotRoutes(this WebApplication app)
    {
        app.MapCatalogus();
        // Spots (2.1–2.3): elke 5 minuten nieuwe koppen ophalen; zoeken in SQLite/FTS5.
        app.MapGet("/api/spots", async (string? q, int? categorie, string? sub, string? poster, int? pagina, int? perPagina, bool? gegroepeerd, string? groep, string? veld, string? jaar, string? sorteer, bool? oplopend, bool? bewaard, DateTimeOffset? sinds, double? minimumCijfer, string? spotterIds, string? beginletter, bool? perSerie, string? extra, HttpContext ctx, SpotIndex index, GebruikersOpslag gebruikers, MeilisearchZoeker meilisearch, ILoggerFactory loggerFactory, CancellationToken ct) =>
        {
            var performance = loggerFactory.CreateLogger("Performance.SQLite");
            SpotLijst ZoekSQLite(SpotZoekVraag v)
            {
                var klok = Stopwatch.StartNew();
                var resultaat = index.Zoek(v);
                klok.Stop();
                if (klok.Elapsed >= TimeSpan.FromMilliseconds(250))
                    performance.LogWarning("Trage SQLite-spotzoekopdracht: categorie {Categorie}, pagina {Pagina}, gegroepeerd {Gegroepeerd}, {DuurMs} ms", v.Categorie, v.Pagina, v.Gegroepeerd, klok.ElapsedMilliseconds);
                return resultaat;
            }
            var vraag = new SpotZoekVraag(q, categorie, sub?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries),
                poster, pagina ?? 1, perPagina ?? 50, gegroepeerd == true || perSerie == true, groep, veld, jaar, sorteer, oplopend, bewaard ?? false,     // zonder accounts geldt de gedeelde lijst
                bewaard == true && ctx.Items[GebruikersOpslag.ContextSleutel] is GebruikerSessie gs && gebruikers.AccountsAan ? gebruikers.BewaardeIds(gs.Gebruiker.Id) : null, sinds, minimumCijfer,
                spotterIds is null ? null : spotterIds.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Take(100).ToArray(), beginletter, PerSerie: perSerie == true,
                Extra: extra?.Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries).Take(20).ToArray());
            var hits = await meilisearch.ZoekIdsAsync(vraag, ct);
            if (hits is null || hits.Ids.Count == 0) return Results.Ok(ZoekSQLite(vraag));
            var offset = (Math.Max(1, vraag.Pagina) - 1) * Math.Clamp(vraag.PerPagina, 1, 200);
            var ids = hits.Ids.Distinct(StringComparer.Ordinal).ToArray();
            var gevonden = new Dictionary<string, SpotRij>(StringComparer.Ordinal);
            for (var start = 0; start < ids.Length; start += 200)
            {
                var batch = ZoekSQLite(vraag with { Tekst = null, ZoekIds = ids.Skip(start).Take(200).ToArray(), Pagina = 1, PerPagina = 200 });
                foreach (var spot in batch.Spots) gevonden[spot.MessageId] = spot;
            }
            var gerangschikt = ids.Where(gevonden.ContainsKey).Select(id => gevonden[id]).ToArray();
            return Results.Ok(new SpotLijst(hits.Totaal, gerangschikt.Skip(offset).Take(Math.Clamp(vraag.PerPagina, 1, 200)).ToArray()));
        });
        app.MapGet("/api/spots/sync", (SpotSync sync) => sync.Status);
        // Menu en bovenbalk: nieuwe spots per categorie (standaard 24 uur) en actiefste spotters (standaard 72 uur).
        app.MapGet("/api/spots/aantallen", (int? uren, int? spotterUren, SpotIndex index) =>
            index.Aantallen(DateTimeOffset.UtcNow.AddHours(-Math.Clamp(uren ?? 24, 1, 24 * 31)), DateTimeOffset.UtcNow.AddHours(-Math.Clamp(spotterUren ?? 72, 1, 24 * 31))));
        app.MapGet("/api/spots/series-aantallen", (SpotIndex index) => index.SerieAantallen());
        // Blokkeren (2.6): op spotter-id; spots en reacties van geblokkeerde spotters verdwijnen uit de lijsten.
        app.MapGet("/api/spots/geblokkeerd", (SpotIndex index) => index.Blokkades());
        app.MapPost("/api/spots/geblokkeerd", async (BlokkeerVerzoek v, SpotIndex index, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(v.SpotterId) || v.SpotterId.Length > 64)
                return Results.Json(new Melding("Spotter-id ontbreekt of is ongeldig."), ServerJson.Default.Melding, statusCode: 400);
            await index.BlokkeerAsync(v.SpotterId.Trim(), v.Poster?.Trim(), v.Reden?.Trim(), ct);
            return Results.NoContent();
        });
        app.MapDelete("/api/spots/geblokkeerd/{spotterId}", async (string spotterId, SpotIndex index, CancellationToken ct) =>
            await index.DeblokkeerAsync(spotterId, ct) ? Results.NoContent() : Results.NotFound());
        // Eigen lijst (watchlist): ids opvragen, spot erop zetten of eraf halen. De lijst zelf: /api/spots?bewaard=true.
        app.MapGet("/api/spots/bewaard", (HttpContext ctx, SpotIndex index, GebruikersOpslag users) => users.AccountsAan && ctx.Items[GebruikersOpslag.ContextSleutel] is GebruikerSessie gs ? users.BewaardeIds(gs.Gebruiker.Id) : index.Bewaard());
        app.MapPut("/api/spots/{messageId}/bewaard", async (string messageId, HttpContext ctx, SpotIndex index, GebruikersOpslag users, CancellationToken ct) =>
        {
            if (messageId.Length > 250) return Results.BadRequest();
            if (users.AccountsAan && ctx.Items[GebruikersOpslag.ContextSleutel] is GebruikerSessie gs) users.ZetBewaard(gs.Gebruiker.Id, messageId, true);
            else await index.ZetBewaardAsync(messageId, true, ct);
            return Results.NoContent();
        });
        app.MapDelete("/api/spots/{messageId}/bewaard", async (string messageId, HttpContext ctx, SpotIndex index, GebruikersOpslag users, CancellationToken ct) =>
        {
            if (users.AccountsAan && ctx.Items[GebruikersOpslag.ContextSleutel] is GebruikerSessie gs) users.ZetBewaard(gs.Gebruiker.Id, messageId, false);
            else await index.ZetBewaardAsync(messageId, false, ct);
            return Results.NoContent();
        });
    }
}
