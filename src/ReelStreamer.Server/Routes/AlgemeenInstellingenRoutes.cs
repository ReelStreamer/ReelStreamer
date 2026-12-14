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

internal static class AlgemeenInstellingenRoutes
{
    public static void MapAlgemeenInstellingenRoutes(this WebApplication app)
    {
        // Achtergrond (2.8): periode, vooraf laden, sync-interval. Periode geldt voor de eerste keer (en na "opnieuw opbouwen").
        app.MapGet("/api/instellingen/achtergrond", (InstellingenOpslag opslag) => opslag.LeesInstellingen().AchtergrondOfStandaard);
        app.MapPut("/api/instellingen/achtergrond", (AchtergrondInstellingen a, InstellingenOpslag opslag) =>
        {
            var fouten = new Dictionary<string, string>();
            if (a.PeriodeDagen is < 1 or > 36500) fouten["periodeDagen"] = "Kies 1 dag tot 100 jaar, of leeg voor alles.";
            if (a.SyncMinuten is < 0 or > 1440) fouten["syncMinuten"] = "Kies 0 (alleen met de hand) tot 1440 minuten.";
            if (fouten.Count > 0) return Results.BadRequest(new Fouten(fouten));
            opslag.Bewaar(opslag.LeesInstellingen() with { Achtergrond = a }, opslag.LeesGeheimen());
            return Results.NoContent();
        });
        app.MapGet("/api/instellingen/meilisearch", (MeilisearchZoeker meilisearch) =>
            Results.Json(meilisearch.Status(), ServerJson.Default.MeilisearchInstellingenStatus));
        app.MapGet("/api/instellingen/video-omzetting", (VideoOmzettingStatus status) =>
            Results.Json(status.Lees(), ServerJson.Default.VideoOmzettingStatusSnapshot));
        app.MapPut("/api/instellingen/meilisearch", async (MeilisearchInstellingenVerzoek v, MeilisearchZoeker meilisearch, CancellationToken ct) =>
        {
            if (v.Url is null || v.Url.Length > 512 || v.IndexNaam is null || v.IndexNaam.Length is < 1 or > 128 ||
                v.IndexNaam.Any(ch => !char.IsAsciiLetterOrDigit(ch) && ch is not ('_' or '-')))
                return Results.BadRequest(new Melding("Vul een geldige URL en een indexnaam met letters, cijfers, _ of - in."));
            if (v.Aan && (!Uri.TryCreate(v.Url, UriKind.Absolute, out var u) || u.Scheme is not ("http" or "https") || !string.IsNullOrEmpty(u.UserInfo) || !string.IsNullOrEmpty(u.Query) || !string.IsNullOrEmpty(u.Fragment)))
                return Results.BadRequest(new Melding("De Quicksearch-URL moet een http- of https-adres zonder gebruikersnaam of query zijn."));
            if (v.ApiSleutel is { Length: > 2000 }) return Results.BadRequest(new Melding("De API-sleutel is te lang."));
            await meilisearch.OpslaanAsync(v, ct);
            return Results.Json(meilisearch.Status(), ServerJson.Default.MeilisearchInstellingenStatus);
        });

        var inst = app.MapGroup("/api/instellingen/verbindingen");
        inst.MapSnelheidstestRoutes();
        inst.MapGet("", (InstellingenOpslag opslag) =>
        {
            var v = opslag.LeesInstellingen().Verbindingen;
            return VerbindingenDto.Van(v, !string.IsNullOrEmpty(opslag.LeesGeheimen().NewsWachtwoord), opslag.LeesInstellingen().Bijnaam);
        });
        inst.MapPut("", async (VerbindingenWijziging w, InstellingenOpslag opslag, Verbindingen verbindingen, StreamSessies sessies) =>
        {
            var v = w.NaarInstellingen();
            var fouten = Verbindingen.Controleer(v);
            if (w.Bijnaam?.Trim().Length > 64) fouten["bijnaam"] = "De bijnaam mag maximaal 64 tekens bevatten.";
            if (fouten.Count > 0) return Results.BadRequest(new Fouten(fouten));
            var geheimen = opslag.LeesGeheimen();
            if (w.Wachtwoord is not null) geheimen = geheimen with { NewsWachtwoord = w.Wachtwoord.Length == 0 ? null : w.Wachtwoord };
            var huidig = opslag.LeesInstellingen();
            opslag.Bewaar(huidig with { Verbindingen = v, Bijnaam = w.Bijnaam is null ? huidig.Bijnaam : w.Bijnaam.Trim() is { Length: > 0 } naam ? naam : "Anoniem" }, geheimen);
            sessies.Leeg();
            await verbindingen.VernieuwAsync();
            return Results.NoContent();
        });
        inst.MapPost("/test", async (VerbindingenWijziging w, InstellingenOpslag opslag, CancellationToken ct) =>
        {
            var v = w.NaarInstellingen();
            if (Verbindingen.Controleer(v) is { Count: > 0 } fouten) return Results.BadRequest(new Fouten(fouten));
            var ww = w.Wachtwoord ?? opslag.LeesGeheimen().NewsWachtwoord;
            return Results.Ok(await Verbindingen.TestAsync(v, string.IsNullOrEmpty(ww) ? null : ww, ct));
        });
    }
}
