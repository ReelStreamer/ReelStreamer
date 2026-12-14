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
        // Streamingbibliotheek (5.4): .strm-bestanden voor Jellyfin/Kodi/Emby. Naam uit TMDB als dat aan staat, anders uit de release.
        app.MapGet("/api/instellingen/bibliotheek", (InstellingenOpslag opslag) => opslag.LeesInstellingen().BibliotheekOfStandaard);
        app.MapPut("/api/instellingen/bibliotheek", (BibliotheekInstellingen b, InstellingenOpslag opslag) =>
        {
            var fouten = new Dictionary<string, string>();
            if (b.Map is { Length: > 0 } m && (!Path.IsPathFullyQualified(m) || m.Length > 400)) fouten["map"] = "Vul een volledig pad in, bijv. D:\\Media\\NZB of /media/nzb.";
            if (b.BasisUrl is { Length: > 0 } u && (!Uri.TryCreate(u, UriKind.Absolute, out var adres) || adres.Scheme is not ("http" or "https") || !string.IsNullOrEmpty(adres.Query)))
                fouten["basisUrl"] = "Vul het adres van deze server in zoals Jellyfin het ziet, bijv. http://192.168.1.10:8100.";
            if (b.TerugkijkDagen is < 1 or > 365) fouten["terugkijkDagen"] = "Kies 1 tot 365 dagen.";
            if (b.MaxPerRonde is < 1 or > 100) fouten["maxPerRonde"] = "Kies 1 tot 100.";
            if (b.Automatisch && (string.IsNullOrWhiteSpace(b.Map) || string.IsNullOrWhiteSpace(b.BasisUrl))) fouten["automatisch"] = "Vul eerst de map en het serveradres in.";
            if (fouten.Count > 0) return Results.BadRequest(new Fouten(fouten));
            opslag.Bewaar(opslag.LeesInstellingen() with { Bibliotheek = b with { Map = b.Map?.Trim() is { Length: > 0 } mm ? mm : null, BasisUrl = b.BasisUrl?.Trim().TrimEnd('/') is { Length: > 0 } uu ? uu : null } }, opslag.LeesGeheimen());
            return Results.NoContent();
        });
        app.MapGet("/api/bibliotheek", (ReelStreamer.Core.Bibliotheek.StrmBibliotheek bib) => bib.Lijst());
        app.MapPost("/api/bibliotheek", async (BibliotheekVerzoek v, InstellingenOpslag opslag, NzbOpslag nzbs, SpotIndex index, ReelStreamer.Core.Metadata.Tmdb tmdb,
            ReelStreamer.Core.Bibliotheek.StrmBibliotheek bib, CancellationToken ct) =>
        {
            var inst = opslag.LeesInstellingen();
            if (!inst.BibliotheekOfStandaard.Ingesteld) return Results.Json(new Melding("Stel eerst de bibliotheekmap en het serveradres in."), ServerJson.Default.Melding, statusCode: 409);
            if (v.NzbId is null || nzbs.Lees(v.NzbId) is not { } nzb) return Results.NotFound();
            // Naam: spottitel, anders de videobestandsnaam.
            var naam = index.SpotVanNzb(v.NzbId) is { } spot && index.TitelVan(spot) is { } t ? t.Titel
                : Path.GetFileNameWithoutExtension((NzbOpslag.KiesVideo(nzb) ?? nzb.Bestanden[0]).Bestandsnaam);
            ReelStreamer.Core.Metadata.FilmInfo? info = null;
            if (inst.MetadataOfStandaard.Aan && tmdb.Ingesteld)
                try { info = await tmdb.ZoekAsync(naam, ct); }
                catch (Exception e) when (e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested) { }
            var b = inst.BibliotheekOfStandaard;
            try { return Results.Ok(bib.VoegToe(b.Map!, b.BasisUrl!, v.NzbId, naam, info?.Titel is { Length: > 0 } ti ? ti : null, info?.Jaar, index.SpotVanNzb(v.NzbId) is { } sp ? index.GroepVan(sp) : null)); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            { return Results.Json(new Melding($"Kan niet schrijven in de bibliotheekmap: {e.Message}"), ServerJson.Default.Melding, statusCode: 500); }
        });
        app.MapDelete("/api/bibliotheek/{nzbId}", (string nzbId, InstellingenOpslag opslag, ReelStreamer.Core.Bibliotheek.StrmBibliotheek bib) =>
        {
            var b = opslag.LeesInstellingen().BibliotheekOfStandaard;
            if (b.Map is null) return Results.NotFound();
            try { return bib.Verwijder(b.Map, nzbId) ? Results.NoContent() : Results.NotFound(); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException)
            { return Results.Json(new Melding($"Kan niet verwijderen: {e.Message}"), ServerJson.Default.Melding, statusCode: 500); }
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
