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

internal static class FilminfoRoutes
{
    public static void MapFilminfoRoutes(this WebApplication app)
    {
        // Posters en filminfo (2.5): TMDB met de eigen sleutel van de gebruiker. Sleutel nooit terugsturen of loggen.
        app.MapGet("/api/instellingen/metadata", (InstellingenOpslag opslag) =>
        {
            var m = opslag.LeesInstellingen().MetadataOfStandaard;
            var g=opslag.LeesGeheimen();
            return new MetadataDto(m.Aan, m.Taal, !string.IsNullOrEmpty(g.TmdbSleutel),!string.IsNullOrEmpty(g.CijferSleutel),!string.IsNullOrEmpty(g.SteamSleutel));
        });
        app.MapPut("/api/instellingen/metadata", (MetadataWijziging w, InstellingenOpslag opslag) =>
        {
            if (w.Taal is not { Length: >= 2 and <= 10 } || !w.Taal.All(ch => char.IsAsciiLetter(ch) || ch == '-'))
                return Results.BadRequest(new Fouten(new() { ["taal"] = "Taal als nl-NL of en-US." }));
            if (w.Sleutel is { Length: > 1000 }) return Results.BadRequest(new Fouten(new() { ["sleutel"] = "Sleutel is te lang." }));
            if (w.CijferSleutel is { Length: > 1000 }) return Results.BadRequest(new Fouten(new() { ["cijferSleutel"] = "Sleutel is te lang." }));
            if (w.SteamSleutel is { Length: > 200 }) return Results.BadRequest(new Fouten(new() { ["steamSleutel"] = "Steam-sleutel is te lang." }));
            var geheimen = opslag.LeesGeheimen();
            if (w.Sleutel is not null) geheimen = geheimen with { TmdbSleutel = w.Sleutel.Trim().Length == 0 ? null : w.Sleutel.Trim() };
            if (w.CijferSleutel is not null) geheimen = geheimen with { CijferSleutel = w.CijferSleutel.Trim().Length == 0 ? null : w.CijferSleutel.Trim() };
            if (w.SteamSleutel is not null) geheimen = geheimen with { SteamSleutel = w.SteamSleutel.Trim().Length == 0 ? null : w.SteamSleutel.Trim() };
            opslag.Bewaar(opslag.LeesInstellingen() with { Metadata = new MetadataInstellingen(w.Aan, w.Taal) }, geheimen);
            return Results.NoContent();
        });
        app.MapPost("/api/instellingen/metadata/test", async (MetadataTestVerzoek? w, ReelStreamer.Core.Metadata.Tmdb tmdb, CancellationToken ct) =>
        {
            if (string.IsNullOrWhiteSpace(w?.Sleutel) && !tmdb.Ingesteld) return Results.Json(new Melding("Vul eerst een TMDB-sleutel in."), ServerJson.Default.Melding, statusCode: 400);
            try { await tmdb.TestAsync(w?.Sleutel, ct); return Results.Json(new Melding("TMDB-sleutel werkt."), ServerJson.Default.Melding); }
            catch (ReelStreamer.Core.Metadata.TmdbFout e) when (e.Status == System.Net.HttpStatusCode.Unauthorized)
            { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 400); }
            catch (Exception e) when (e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException or TaskCanceledException)
            { return Results.Json(new Melding("TMDB niet bereikbaar."), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapPost("/api/instellingen/metadata/cijfer-test", async (MetadataTestVerzoek? w, MdbListRatings ratings, CancellationToken ct) =>
            await ratings.TestSleutelAsync(w?.Sleutel, ct)
                ? Results.Json(new Melding("MDBList-sleutel werkt."), ServerJson.Default.Melding)
                : Results.Json(new Melding("MDBList-sleutel is ongeldig of MDBList is niet bereikbaar."), ServerJson.Default.Melding, statusCode: 400));
        // Info per spot (alleen beeld, categorie 0). Meerdere tegelijk voor de posterwand: POST met ids (max 50), 4 tegelijk.
        app.MapPost("/api/spots/info", async (InfoVerzoek v, SpotIndex index, InstellingenOpslag opslag, ReelStreamer.Core.Metadata.Tmdb tmdb, MdbListRatings ratings, CancellationToken ct) =>
        {
            if (!opslag.LeesInstellingen().MetadataOfStandaard.Aan || !tmdb.Ingesteld)
                return Results.Json(new Melding("Posters staan uit of er is geen TMDB-sleutel."), ServerJson.Default.Melding, statusCode: 503);
            var ids = (v.Ids ?? []).Where(i => !string.IsNullOrWhiteSpace(i)).Distinct().Take(50).ToList();
            var uit = new System.Collections.Concurrent.ConcurrentDictionary<string, ReelStreamer.Core.Metadata.FilmInfo?>();
            try
            {
                await Parallel.ForEachAsync(ids, new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = ct }, async (id, c) =>
                    uit[id] = index.TitelVan(id) is { Categorie: 0 } s ? await tmdb.ZoekAsync(s.Titel, index.ImdbVan(id), c) : null);
            }
            catch (ReelStreamer.Core.Metadata.TmdbFout e) when (e.Status == System.Net.HttpStatusCode.Unauthorized)
            { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 503); }
            catch (Exception e) when (e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested) { }  // wat lukte gaat mee
            var cijfers = v.RottenTomatoes
                ? await ratings.LeesTomatometerAsync(uit.Values.OfType<FilmInfo>(), ct)
                : null;
            return Results.Ok(ids.Select(id =>
            {
                var info = uit.GetValueOrDefault(id);
                if (info is not null && cijfers?.GetValueOrDefault((info.Soort, info.TmdbId)) is { } score)
                    info = info with { RottenTomatoes = score };
                return new SpotInfo(id, info);
            }).ToList());
        });
        // Cast en "meer zoals dit" voor de detailpagina; verwante titels alleen als er ook een eigen spot van is.
        app.MapGet("/api/spots/{messageId}/extra", async (string messageId, string? deel, SpotIndex index, InstellingenOpslag opslag, ReelStreamer.Core.Metadata.Tmdb tmdb, CancellationToken ct) =>
        {
            if (!opslag.LeesInstellingen().MetadataOfStandaard.Aan || !tmdb.Ingesteld)
                return Results.Json(new Melding("Posters staan uit of er is geen TMDB-sleutel."), ServerJson.Default.Melding, statusCode: 503);
            var leeg = new SpotExtra([], [], []);
            if (index.TitelVan(messageId) is not { Categorie: 0 } s) return Results.Ok(leeg);
            try
            {
                if (await index.KoppelAsync(tmdb, messageId, s.Titel, ct) is not { } info) return Results.Ok(leeg);
                var extra = await tmdb.ExtraAsync(info, ct);
                // deel=cast slaat het zoeken in de eigen spots over, zodat de cast niet op "meer zoals dit" wacht.
                var meer = deel == "cast" ? [] : ReelStreamer.Core.Metadata.Tmdb.InEigenSpots(extra.Verwant, index, soort: info.Soort);
                return Results.Ok(new SpotExtra(extra.Regie, extra.Cast, meer));
            }
            catch (ReelStreamer.Core.Metadata.TmdbFout e) when (e.Status == System.Net.HttpStatusCode.Unauthorized)
            { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 503); }
            catch (Exception e) when (e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
            { return Results.Json(new Melding("TMDB niet bereikbaar."), ServerJson.Default.Melding, statusCode: 502); }
        });
        // Cijfers (TMDB, IMDb, Rotten Tomatoes) en de verschijningsdatum van de film of serie van deze spot.
        app.MapGet("/api/spots/{messageId}/titel", async (string messageId, SpotIndex index, InstellingenOpslag opslag, ReelStreamer.Core.Metadata.Tmdb tmdb, MdbListRatings ratings, CancellationToken ct) =>
        {
            if (!opslag.LeesInstellingen().MetadataOfStandaard.Aan || !tmdb.Ingesteld || index.TitelVan(messageId) is not { Categorie: 0 } s) return Results.NotFound();
            try
            {
                if (await index.KoppelAsync(tmdb, messageId, s.Titel, ct) is not { } info || await tmdb.TitelAsync(info.Soort, info.TmdbId, ct) is not { } titel)
                    return Results.NotFound();
                return Results.Json(titel with { Cijfers = await ratings.LeesAsync(info.Soort, info.TmdbId, ct) }, ServerJson.Default.TmdbTitelGegevens);
            }
            catch (Exception e) when (e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
            { return Results.NotFound(); }      // zonder cijfers blijft de pagina gewoon werken
        });
        // Andere versies van dezelfde film of aflevering.
        app.MapGet("/api/spots/{messageId}/versies", async (string messageId, SpotIndex index, Koppelaar koppelaar, CancellationToken ct) =>
        {
            await koppelaar.BijOpenenAsync(index, messageId, ct);      // games en muziek: de geopende spot gaat voor
            return Results.Ok(index.Versies(messageId));
        });
        app.MapGet("/api/spots/{messageId}/steam", async (string messageId,int? appid,SpotIndex index,InstellingenOpslag opslag,GebruikersOpslag users,HttpContext ctx,ISteamApi steam,CancellationToken ct) =>
        {
            var spot=index.TitelVan(messageId);
            if(spot is null||spot.Value.Categorie!=2)return Results.NotFound();
            var key=users.AccountsAan
                ? users.LeesSteamSleutel(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id)
                : opslag.LeesGeheimen().SteamSleutel;
            if(string.IsNullOrWhiteSpace(key))return Results.NoContent();
            try { return await steam.ZoekAsync(spot.Value.Titel,appid,key,ct) is { } result?Results.Ok(result):Results.NotFound(); }
            catch(SteamApiFout e) when(e.Status is HttpStatusCode.BadRequest or HttpStatusCode.Unauthorized){return Results.BadRequest(new Melding("Steam AppID of API-sleutel is ongeldig."));}
            catch(SteamApiFout){return Results.Json(new Melding("Steam is tijdelijk niet bereikbaar."),ServerJson.Default.Melding,statusCode:502);}
        });
    }
}
