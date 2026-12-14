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

internal static class AanmeldRoutes
{
    public static void MapAanmeldRoutes(this WebApplication app, string data, bool accountsVereist)
    {
        app.MapGet("/api/aanmelden/status", (HttpContext ctx, GebruikersOpslag opslag) =>
        {
            var g = ctx.Items[GebruikersOpslag.ContextSleutel] as GebruikerSessie;
            return new GebruikersStatus(opslag.AccountsAan, g is not null, g?.Gebruiker.Naam, g?.Gebruiker.Rol);
        });
        app.MapGet("/api/instellen/status", (GebruikersOpslag opslag, InstellingenOpslag instellingen) =>
        {
            var pad = Path.Combine(data, "installatie-wizard-open");
            var legeInstallatie = !opslag.AccountsAan && (accountsVereist || !instellingen.HeeftBestaandeInstellingen);
            if (legeInstallatie && !File.Exists(pad)) File.WriteAllText(pad, "");
            return Results.Json(new InstallatieStatus(File.Exists(pad) || legeInstallatie,
                opslag.AccountsAan, opslag.LijstGebruikers().Count > 0, accountsVereist), ServerJson.Default.InstallatieStatus);
        });
        app.MapPost("/api/instellen/start", (HttpContext ctx) =>
        {
            File.WriteAllText(Path.Combine(data, "installatie-wizard-open"), "");
            return Results.NoContent();
        });
        app.MapPost("/api/instellen/voltooien", (HttpContext ctx, GebruikersOpslag opslag, Verbindingen verbindingen, SpotSync sync) =>
        {
            if (opslag.AccountsAan && (ctx.Items[GebruikersOpslag.ContextSleutel] as GebruikerSessie)?.Gebruiker.Rol != "beheerder") return Results.Forbid();
            try { File.Delete(Path.Combine(data, "installatie-wizard-open")); }
            catch (IOException) { return Results.Problem("De wizardstatus kon niet worden opgeslagen.", statusCode: 500); }
            if (verbindingen.Ingesteld) _ = Task.Run(async () => await sync.RondeAsync());
            return Results.NoContent();
        });
        app.MapPost("/api/aanmelden", (AanmeldVerzoek v, HttpContext ctx, GebruikersOpslag opslag) =>
        {
            var r = opslag.Aanmelden(v.Naam, v.Wachtwoord, ctx.Connection.RemoteIpAddress);
            if (r.WachttijdSeconden is { } wachttijd) { ctx.Response.Headers.RetryAfter = wachttijd.ToString(); return Results.Json(new Melding("Te veel aanmeldpogingen."), ServerJson.Default.Melding, statusCode: 429); }
            if (r.Gebruiker is null || r.Token is null) return Results.Json(new Melding("Naam of wachtwoord is onjuist."), ServerJson.Default.Melding, statusCode: 401);
            ctx.Response.Cookies.Append(GebruikersOpslag.SessieCookie, r.Token, new CookieOptions { HttpOnly = true, SameSite = SameSiteMode.Strict, Secure = ctx.Request.IsHttps, Path = "/", MaxAge = TimeSpan.FromDays(30) });
            return Results.Ok(new GebruikersStatus(true, true, r.Gebruiker.Naam, r.Gebruiker.Rol));
        });
        app.MapPut("/api/instellingen/modus", (AccountModusWijziging v, HttpContext ctx, GebruikersOpslag opslag, SpotIndex index, InstellingenOpslag instellingen) =>
        {
            if (v.Modus == "een")
            {
                if (accountsVereist) return Results.BadRequest(new Melding("Deze installatie vereist gebruikersaccounts."));
                if (opslag.AccountsAan && v.Bevestiging != "EEN GEBRUIKER") return Results.BadRequest(new Melding("Typ EEN GEBRUIKER om accounts uit te schakelen."));
                opslag.SluitAlleSessies();
                try { opslag.ZetAccountsAan(false); }
                catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { return Results.Problem("De gebruikersmodus kon niet worden opgeslagen.", statusCode: 500); }
                ctx.Response.Cookies.Delete(GebruikersOpslag.SessieCookie, new CookieOptions { Path = "/", SameSite = SameSiteMode.Strict, Secure = ctx.Request.IsHttps });
                return Results.Json(new GebruikersStatus(false, false, null, null), ServerJson.Default.GebruikersStatus);
            }
            if (v.Modus != "meerdere") return Results.BadRequest(new Melding("Kies één gebruiker of meerdere gebruikers."));
            if (opslag.AccountsAan) return Results.Ok(new GebruikersStatus(true, true, ((GebruikerSessie?)ctx.Items[GebruikersOpslag.ContextSleutel])?.Gebruiker.Naam, "beheerder"));

            AanmeldResultaat login;
            var bestaandeGebruikers = opslag.LijstGebruikers();
            if (bestaandeGebruikers.Count == 0)
            {
                var eerste = opslag.EersteGebruiker(v.Naam ?? "", v.Wachtwoord ?? "", ctx.Connection.RemoteIpAddress, v.Instelcode, index.Bewaard(), instellingen.LeesInstellingen().ReleaseOfStandaard);
                if (eerste.Gebruiker is null) return Results.BadRequest(new Melding(eerste.Fout ?? "Beheerdersaccount maken is mislukt."));
                login = opslag.Aanmelden(eerste.Gebruiker.Naam, v.Wachtwoord, ctx.Connection.RemoteIpAddress);
            }
            else login = opslag.Aanmelden(v.Naam, v.Wachtwoord, ctx.Connection.RemoteIpAddress);
            if (login.Gebruiker?.Rol != "beheerder" || login.Token is null)
            {
                if (login.Token is { } ongeldigToken && opslag.VerifieerAanvraag(ongeldigToken, null) is { } ongeldigSessie)
                { opslag.SluitSessie(ongeldigSessie.SessieHash); if (ongeldigSessie.SessieHash is not null) System.Security.Cryptography.CryptographicOperations.ZeroMemory(ongeldigSessie.SessieHash); }
                return Results.Json(new Melding("Beheerdersnaam of wachtwoord is onjuist."), ServerJson.Default.Melding, statusCode: 401);
            }
            try { opslag.ZetAccountsAan(true); }
            catch (Exception ex) when (ex is IOException or UnauthorizedAccessException) { return Results.Problem("De gebruikersmodus kon niet worden opgeslagen.", statusCode: 500); }
            ctx.Response.Cookies.Append(GebruikersOpslag.SessieCookie, login.Token, new CookieOptions { HttpOnly = true, SameSite = SameSiteMode.Strict, Secure = ctx.Request.IsHttps, Path = "/", MaxAge = TimeSpan.FromDays(30) });
            return Results.Ok(new GebruikersStatus(true, true, login.Gebruiker.Naam, login.Gebruiker.Rol));
        });
        app.MapDelete("/api/aanmelden", (HttpContext ctx, GebruikersOpslag opslag) =>
        {
            var g = ctx.Items[GebruikersOpslag.ContextSleutel] as GebruikerSessie;
            opslag.SluitSessie(g?.SessieHash);
            ctx.Response.Cookies.Delete(GebruikersOpslag.SessieCookie, new CookieOptions { Path = "/", SameSite = SameSiteMode.Strict, Secure = ctx.Request.IsHttps });
            return Results.NoContent();
        });
        app.MapPost("/api/gebruikers/eerste", (EersteGebruikerVerzoek v, HttpContext ctx, GebruikersOpslag opslag, SpotIndex index, InstellingenOpslag instellingen) =>
        {
            var code = ctx.Request.Headers["X-Installatiecode"].FirstOrDefault() ?? v.Instelcode;
            var r = opslag.EersteGebruiker(v.Naam ?? "", v.Wachtwoord ?? "", ctx.Connection.RemoteIpAddress, code, index.Bewaard(), instellingen.LeesInstellingen().ReleaseOfStandaard, v.Weergave);
            if (r.Gebruiker is null) return Results.BadRequest(new Melding(r.Fout ?? "Account aanmaken is mislukt."));
            return Results.Created("/api/aanmelden/status", new GebruikersStatus(true, false, null, null));
        });
        app.MapGet("/api/gebruikers", (GebruikersOpslag opslag) => opslag.LijstGebruikers());
        app.MapPost("/api/gebruikers", (GebruikerAanmaak v, GebruikersOpslag opslag) =>
        {
            var r = opslag.VoegToe(v.Naam, v.Wachtwoord, v.Rol);
            return r.Gebruiker is null ? Results.BadRequest(new Melding(r.Fout ?? "Gebruiker aanmaken is mislukt.")) : Results.Created($"/api/gebruikers/{r.Gebruiker.Id}", new GebruikerInfo(r.Gebruiker.Id, r.Gebruiker.Naam, r.Gebruiker.Rol));
        });
        app.MapPut("/api/gebruikers/{id:long}", (long id, GebruikerWijziging v, GebruikersOpslag opslag) =>
        {
            var r = opslag.WijzigGebruiker(id, v);
            return r.Gebruiker is null ? Results.BadRequest(new Melding(r.Fout ?? "Gebruiker wijzigen is mislukt.")) : Results.Ok(new GebruikerInfo(r.Gebruiker.Id, r.Gebruiker.Naam, r.Gebruiker.Rol));
        });
        app.MapDelete("/api/gebruikers/{id:long}", async (long id, GebruikersOpslag opslag, MeldingenOpslag meldingen, PluginBeheer plugins) =>
        {
            if (opslag.VerwijderGebruiker(id) is { } fout) return Results.Conflict(new Melding(fout));
            meldingen.WisGebruiker(id);
            await plugins.MeldGebeurtenisAsync("gebruiker-verwijderd", 1, gebruikerId: id);
            return Results.NoContent();
        });
    }
}
