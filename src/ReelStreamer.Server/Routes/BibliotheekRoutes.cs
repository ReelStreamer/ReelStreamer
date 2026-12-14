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

internal static class BibliotheekRoutes
{
    public static void MapBibliotheekRoutes(this WebApplication app)
    {
        // Usenet-beschikbaarheid (5.8): uitslagen, nu controleren, en bij gaten de beste andere versie van dezelfde film.
        app.MapGet("/api/beschikbaarheid", (ReelStreamer.Core.Controle.Beschikbaarheid controle) => controle.Lijst());
        app.MapGet("/api/nzb/{id}/beschikbaarheid", (string id, ReelStreamer.Core.Controle.Beschikbaarheid controle, SpotIndex index, InstellingenOpslag opslag) =>
            controle.Laatste(id) is { } u ? Results.Ok(BeschikbaarheidDto.Van(u, index, opslag)) : Results.NotFound());
        app.MapPost("/api/nzb/{id}/beschikbaarheid", async (string id, NzbOpslag nzbs, Verbindingen verbindingen, ReelStreamer.Core.Controle.Beschikbaarheid controle,
            SpotIndex index, InstellingenOpslag opslag, CancellationToken ct) =>
        {
            if (nzbs.Lees(id) is not { } nzb) return Results.NotFound();
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            try { return Results.Ok(BeschikbaarheidDto.Van(await controle.ControleerAsync(id, nzb, verbindingen.Sync, ct, opslag.LeesInstellingen().ControleOfStandaard.MaxGelijktijdigeControles(DateTime.Now)), index, opslag)); }
            catch (NntpFout e) { return Results.Json(new Melding($"Newsserver: {e.Message}"), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapGet("/api/instellingen/controle", (InstellingenOpslag opslag) => opslag.LeesInstellingen().ControleOfStandaard);
        app.MapPut("/api/instellingen/controle", (ControleInstellingen c, InstellingenOpslag opslag) =>
        {
            var fouten = new Dictionary<string, string>();
            if (c.Uur is < 0 or > 23) fouten["uur"] = "Kies een uur van 0 tot 23.";
            if (c.Dagen is < 1 or > 365) fouten["dagen"] = "Kies 1 tot 365 dagen.";
            if (c.DagGelijktijdigeControles is < 1 or > 16) fouten["dagGelijktijdigeControles"] = "Kies 1 tot 16 gelijktijdige controles.";
            if (c.NachtGelijktijdigeControles is < 1 or > 16) fouten["nachtGelijktijdigeControles"] = "Kies 1 tot 16 gelijktijdige controles.";
            if (fouten.Count > 0) return Results.BadRequest(new Fouten(fouten));
            opslag.Bewaar(opslag.LeesInstellingen() with { Controle = c }, opslag.LeesGeheimen());
            return Results.NoContent();
        });
        // Wachtwoordboek (5.7). Wachtwoorden nooit loggen; DELETE met query-parameters (geen pad: geen wachtwoord in route-logs).
        app.MapGet("/api/wachtwoorden", (WachtwoordBoek boek) => boek.Lijst());
        app.MapPost("/api/wachtwoorden", (WachtwoordVerzoek v, WachtwoordBoek boek) =>
            boek.VoegToe(v.Wachtwoord) ? Results.NoContent()
                : Results.Json(new Melding("Vul een wachtwoord in van hooguit 128 tekens."), ServerJson.Default.Melding, statusCode: 400));
        app.MapDelete("/api/wachtwoorden", (string wachtwoord, string? afzender, WachtwoordBoek boek) =>
            boek.Verwijder(wachtwoord, afzender) ? Results.NoContent() : Results.NotFound());
        app.MapGet("/api/instellingen/wachtwoorden", (InstellingenOpslag opslag) => opslag.LeesInstellingen().WachtwoordenOfStandaard);
        app.MapPut("/api/instellingen/wachtwoorden", (WachtwoordInstellingen w, InstellingenOpslag opslag) =>
        {
            if (w.MaxKandidaten is < 1 or > 50) return Results.BadRequest(new Fouten(new() { ["maxKandidaten"] = "Kies 1 tot 50." }));
            opslag.Bewaar(opslag.LeesInstellingen() with { Wachtwoorden = w }, opslag.LeesGeheimen());
            return Results.NoContent();
        });
    }
}
