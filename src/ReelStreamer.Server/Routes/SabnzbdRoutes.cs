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

internal static class SabnzbdRoutes
{
    public static void MapSabnzbdRoutes(this WebApplication app)
    {
        // SABnzbd (8.4): een bewaarde NZB naar de externe wachtrij sturen en die wachtrij beheren.
        app.MapGet("/api/sabnzbd/queue", async (InstellingenOpslag opslag, CancellationToken ct) =>
        {
            var i = opslag.LeesInstellingen().SabnzbdOfStandaard;
            var sleutel = opslag.LeesGeheimen().SabnzbdApiSleutel;
            if (!i.Aan || !i.Ingesteld || string.IsNullOrWhiteSpace(sleutel)) return Results.Json(new Melding("SABnzbd staat uit of is nog niet ingesteld (Instellingen)."), ServerJson.Default.Melding, statusCode: 409);
            try { return Results.Json(await SabnzbdApi.WachtrijAsync(i.Url, sleutel, ct), ServerJson.Default.SabnzbdWachtrij); }
            catch (SabnzbdFout e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapPost("/api/sabnzbd/nzb/{id}", async (string id, InstellingenOpslag opslag, NzbOpslag nzbs, CancellationToken ct) =>
        {
            var i = opslag.LeesInstellingen().SabnzbdOfStandaard;
            var sleutel = opslag.LeesGeheimen().SabnzbdApiSleutel;
            if (!i.Aan || !i.Ingesteld || string.IsNullOrWhiteSpace(sleutel)) return Results.Json(new Melding("SABnzbd staat uit of is nog niet ingesteld (Instellingen)."), ServerJson.Default.Melding, statusCode: 409);
            if (nzbs.Lees(id) is not { } nzb || nzbs.LeesBytes(id) is not { } bytes) return Results.NotFound();
            var naam = nzb.Bestanden.FirstOrDefault()?.Bestandsnaam ?? $"NZB-{id}.nzb";
            try { return Results.Json(await SabnzbdApi.VoegToeAsync(i.Url, sleutel, naam, bytes, ct), ServerJson.Default.SabnzbdToevoeging, statusCode: 202); }
            catch (SabnzbdFout e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapPost("/api/sabnzbd/queue/pause", async (InstellingenOpslag opslag, CancellationToken ct) =>
        {
            var i = opslag.LeesInstellingen().SabnzbdOfStandaard; var sleutel = opslag.LeesGeheimen().SabnzbdApiSleutel;
            if (!i.Aan || !i.Ingesteld || string.IsNullOrWhiteSpace(sleutel)) return Results.Json(new Melding("SABnzbd staat uit of is nog niet ingesteld (Instellingen)."), ServerJson.Default.Melding, statusCode: 409);
            try { await SabnzbdApi.ActieAsync(i.Url, sleutel, "pause", ct: ct); return Results.NoContent(); }
            catch (SabnzbdFout e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapPost("/api/sabnzbd/queue/resume", async (InstellingenOpslag opslag, CancellationToken ct) =>
        {
            var i = opslag.LeesInstellingen().SabnzbdOfStandaard; var sleutel = opslag.LeesGeheimen().SabnzbdApiSleutel;
            if (!i.Aan || !i.Ingesteld || string.IsNullOrWhiteSpace(sleutel)) return Results.Json(new Melding("SABnzbd staat uit of is nog niet ingesteld (Instellingen)."), ServerJson.Default.Melding, statusCode: 409);
            try { await SabnzbdApi.ActieAsync(i.Url, sleutel, "resume", ct: ct); return Results.NoContent(); }
            catch (SabnzbdFout e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapDelete("/api/sabnzbd/queue/{id}", async (string id, InstellingenOpslag opslag, CancellationToken ct) =>
        {
            var i = opslag.LeesInstellingen().SabnzbdOfStandaard; var sleutel = opslag.LeesGeheimen().SabnzbdApiSleutel;
            if (!i.Aan || !i.Ingesteld || string.IsNullOrWhiteSpace(sleutel)) return Results.Json(new Melding("SABnzbd staat uit of is nog niet ingesteld (Instellingen)."), ServerJson.Default.Melding, statusCode: 409);
            if (id.Length is < 1 or > 200 || id.Any(char.IsControl)) return Results.BadRequest(new Melding("Ongeldig SABnzbd-taaknummer."));
            try { await SabnzbdApi.ActieAsync(i.Url, sleutel, "delete", id, ct); return Results.NoContent(); }
            catch (SabnzbdFout e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
    }
}
