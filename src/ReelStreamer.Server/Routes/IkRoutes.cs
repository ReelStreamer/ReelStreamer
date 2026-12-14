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

internal static class IkRoutes
{
    public static void MapIkRoutes(this WebApplication app, string data)
    {
        app.MapGet("/api/ik/instellingen", (HttpContext ctx, GebruikersOpslag opslag) => opslag.LeesVoorkeuren(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id));
        app.MapPut("/api/ik/instellingen", (GebruikersVoorkeurenWijziging v, HttpContext ctx, GebruikersOpslag opslag) => { opslag.BewaarVoorkeuren(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id, v); return Results.NoContent(); });
        app.MapGet("/api/ik/plugins", (HttpContext ctx, GebruikersOpslag users) =>
        {
            if (ctx.Items[GebruikersOpslag.ContextSleutel] is not GebruikerSessie sessie) return Results.Unauthorized();
            var uid = sessie.Gebruiker.Id;
            var plugins = PluginHulp.Alle(data)
                .Where(p => p.GebruikersInstellingen is { Count: > 0 }).Select(p => PluginHulp.VoorkeurenVoorClient(p, uid, users)).ToArray();
            return Results.Ok(plugins);
        });
        app.MapPut("/api/ik/plugins/{id}/voorkeuren", (string id, PluginGebruikersVoorkeurWijziging wijziging, HttpContext ctx, GebruikersOpslag users) =>
        {
            if (ctx.Items[GebruikersOpslag.ContextSleutel] is not GebruikerSessie sessie) return Results.Unauthorized();
            var manifest = PluginHulp.Zoek(data, id);
            if (manifest?.GebruikersInstellingen is not { Count: > 0 } schema) return Results.NotFound();
            var regels = schema.ToDictionary(i => i.Sleutel, StringComparer.Ordinal);
            foreach (var (naam, waarde) in wijziging.Waarden)
            {
                if (!regels.TryGetValue(naam, out var regel)) return Results.BadRequest(new Melding($"Onbekende gebruikersinstelling: {naam}."));
                if (waarde.ValueKind != JsonValueKind.Null && ReelStreamer.Core.Plugins.PluginInstellingen.Fout(regel, waarde) is { } fout)
                    return Results.BadRequest(new Melding($"{naam}: {fout}"));
            }
            var uid = sessie.Gebruiker.Id;
            var opgeslagen = users.LeesPluginVoorkeuren(uid, id);
            foreach (var (naam, waarde) in wijziging.Waarden)
            {
                if (waarde.ValueKind == JsonValueKind.Null) opgeslagen.Remove(naam);
                else opgeslagen[naam] = waarde;
            }
            users.BewaarPluginVoorkeuren(uid, id, opgeslagen);
            return Results.NoContent();
        });
        app.MapGet("/api/ik/plugins/{id}/voorkeuren", (string id, HttpContext ctx, GebruikersOpslag users) =>
        {
            if (ctx.Items[GebruikersOpslag.ContextSleutel] is not GebruikerSessie sessie) return Results.Unauthorized();
            var manifest = PluginHulp.Zoek(data, id);
            return manifest?.GebruikersInstellingen is { Count: > 0 } schema
                ? Results.Ok(PluginHulp.VoorkeurenVoorClient(manifest, sessie.Gebruiker.Id, users))
                : Results.NotFound();
        });
        app.MapGet("/api/ik/steam-sleutel", (HttpContext ctx, GebruikersOpslag users, InstellingenOpslag settings) =>
        {
            var key = users.AccountsAan
                ? users.LeesSteamSleutel(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id)
                : settings.LeesGeheimen().SteamSleutel;
            return Results.Json(new SteamSleutelStatus(!string.IsNullOrWhiteSpace(key)), ServerJson.Default.SteamSleutelStatus);
        });
        app.MapPut("/api/ik/steam-sleutel", (SteamSleutelWijziging w, HttpContext ctx, GebruikersOpslag users, InstellingenOpslag settings) =>
        {
            if (w.Sleutel is { Length: > 200 }) return Results.BadRequest(new Melding("Steam-sleutel is te lang."));
            if (users.AccountsAan)
                users.BewaarSteamSleutel(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id, w.Sleutel);
            else
            {
                var secrets = settings.LeesGeheimen();
                settings.Bewaar(settings.LeesInstellingen(), secrets with { SteamSleutel = string.IsNullOrWhiteSpace(w.Sleutel) ? null : w.Sleutel.Trim() });
            }
            return Results.NoContent();
        });
        app.MapGet("/api/ik/filters",(HttpContext ctx,GebruikersOpslag users)=>Results.Json(users.LeesFilterProfielen(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id),ServerJson.Default.FilterProfielen));
        app.MapPut("/api/ik/filters",(FilterProfielen v,HttpContext ctx,GebruikersOpslag users)=>users.BewaarFilterProfielen(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id,v)?Results.NoContent():Results.BadRequest(new Melding("Filterprofielen ongeldig: maximaal 30 profielen met unieke ids en geldige filters.")));
        app.MapPut("/api/ik/wachtwoord", (WachtwoordWijziging v, HttpContext ctx, GebruikersOpslag opslag) => opslag.WachtwoordWijzigen(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id, v.Oud, v.Nieuw) ? Results.NoContent() : Results.BadRequest(new Melding("Wachtwoord ongeldig of huidig wachtwoord onjuist.")));
        app.MapGet("/api/sleutels", (HttpContext ctx, GebruikersOpslag opslag) => opslag.LijstSleutels(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id));
        app.MapPost("/api/sleutels", (ApiSleutelAanmaak v, HttpContext ctx, GebruikersOpslag opslag) =>
        {
            try { return Results.Ok(opslag.NieuweApiSleutel(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id, v.Naam, ApiToegang.Scope, v.Dagen)); }
            catch (ArgumentException e) { return Results.BadRequest(new Melding(e.Message)); }
        });
        app.MapPost("/api/sleutels/{id}/vernieuw", (string id, HttpContext ctx, GebruikersOpslag opslag) =>
            opslag.VernieuwApiSleutel(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id, id) is { } nieuw ? Results.Ok(nieuw) : Results.NotFound());
        app.MapPost("/api/sleutels/stream/{id}", (string id, HttpContext ctx, GebruikersOpslag opslag) => Results.Ok(opslag.VervangBibliotheekSleutel(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id, id)));
        app.MapPost("/api/sleutels/lokaal", (LokaleSleutelVerzoek v, HttpContext ctx, GebruikersOpslag opslag) =>
            v.Soort is { Length: > 0 and <= 80 } soort && v.Pad is { Length: > 0 and <= 1000 } pad && !(soort + pad).Any(char.IsControl)
                ? Results.Ok(opslag.VervangLokaleSleutel(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id, soort, pad))
                : Results.BadRequest(new Melding("Ongeldig bestand.")));
        app.MapDelete("/api/sleutels/{id}", (string id, HttpContext ctx, GebruikersOpslag opslag) => opslag.TrekSleutelIn(((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id, id) ? Results.NoContent() : Results.NotFound());
    }
}
