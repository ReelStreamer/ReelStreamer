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

internal static class ToegangMiddleware
{
    public static void MapToegangMiddleware(this WebApplication app, string data, DevLogin devLogin)
    {
        app.Use(async (ctx, next) =>
        {
            var opslag = ctx.RequestServices.GetRequiredService<GebruikersOpslag>();
            if (!ctx.Request.Path.StartsWithSegments("/api")) { await next(); return; }
            var pad = ctx.Request.Path.Value ?? "";
            if (!opslag.AccountsAan)
            {
                // De desktopmodus heeft geen login: ook bij een per ongeluk ruimere bind alleen loopback toestaan.
                var host = ctx.Request.Host.Host;
                var hostIsLokaal = string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase)
                    || IPAddress.TryParse(host.Trim('[', ']'), out var hostAdres) && IPAddress.IsLoopback(hostAdres);
                // Docker compose binds host-loopback only; inside its bridge the host request is a non-loopback peer.
                // Trust this only when explicitly enabled and the Host header is loopback.
                var loopbackProxyVertrouwd = hostIsLokaal && string.Equals(ctx.RequestServices.GetRequiredService<IConfiguration>()["TrustLoopbackProxy"], "true", StringComparison.OrdinalIgnoreCase);
                var installatieRoute = ctx.Request.Path == "/api/instellen/status" && HttpMethods.IsGet(ctx.Request.Method)
                    || ctx.Request.Path == "/api/gebruikers/eerste" && HttpMethods.IsPost(ctx.Request.Method)
                        && opslag.InstelcodeGeldig(ctx.Request.Headers["X-Installatiecode"].FirstOrDefault())
                    || (ctx.Request.Path == "/api/instellen/import/voorbeeld" || ctx.Request.Path == "/api/instellen/import" || ctx.Request.Path == "/api/instellen/test-json/voorbeeld" || ctx.Request.Path == "/api/instellen/test-json")
                        && HttpMethods.IsPost(ctx.Request.Method)
                        && opslag.InstelcodeGeldig(ctx.Request.Headers["X-Installatiecode"].FirstOrDefault());
                if ((!GebruikersOpslag.IsLokaal(ctx.Connection.RemoteIpAddress) && !loopbackProxyVertrouwd || !hostIsLokaal) && !installatieRoute) { ctx.Response.StatusCode = 403; return; }
                if ((HttpMethods.IsPost(ctx.Request.Method) || HttpMethods.IsPut(ctx.Request.Method) || HttpMethods.IsDelete(ctx.Request.Method) || HttpMethods.IsPatch(ctx.Request.Method))
                    && ctx.Request.Headers.Origin.Count > 0)
                {
                    var origin = ctx.Request.Headers.Origin.ToString();
                    var eigen = $"{ctx.Request.Scheme}://{ctx.Request.Host}";
                    if (!string.Equals(origin.TrimEnd('/'), eigen.TrimEnd('/'), StringComparison.OrdinalIgnoreCase)) { ctx.Response.StatusCode = 403; return; }
                }
                await next();
                return;
            }
            if ((HttpMethods.IsPost(ctx.Request.Method) || HttpMethods.IsPut(ctx.Request.Method) || HttpMethods.IsDelete(ctx.Request.Method) || HttpMethods.IsPatch(ctx.Request.Method))
                && ctx.Request.Headers.Origin.Count > 0)
            {
                if (!EigenOorsprong(ctx.Request)) { ctx.Response.StatusCode = 403; return; }
            }
            if (pad == "/api/aanmelden/status" && HttpMethods.IsGet(ctx.Request.Method))
            {
                var statusSessie = opslag.VerifieerAanvraag(ctx.Request.Cookies[GebruikersOpslag.SessieCookie], null) ?? devLogin.Sessie(ctx, opslag);
                if (statusSessie is not null) ctx.Items[GebruikersOpslag.ContextSleutel] = statusSessie;
                try { await next(); } finally { if (statusSessie?.SessieHash is not null) System.Security.Cryptography.CryptographicOperations.ZeroMemory(statusSessie.SessieHash); }
                return;
            }
            if (pad == "/api/health" && HttpMethods.IsGet(ctx.Request.Method)
                && ctx.Connection.RemoteIpAddress is { } remoteAdres && IPAddress.IsLoopback(remoteAdres))
            { await next(); return; }
            if (pad == "/api/aanmelden" && HttpMethods.IsPost(ctx.Request.Method)
                || pad == "/api/gebruikers/eerste" && HttpMethods.IsPost(ctx.Request.Method)
                || pad.StartsWith("/api/kern/", StringComparison.Ordinal)) { await next(); return; }
            var sessie = opslag.VerifieerAanvraag(ctx.Request.Cookies[GebruikersOpslag.SessieCookie], ctx.Request.Headers.Authorization.FirstOrDefault()?.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase) == true ? ctx.Request.Headers.Authorization.ToString()[7..] : ctx.Request.Query["sleutel"].FirstOrDefault())
                ?? devLogin.Sessie(ctx, opslag);
            if (sessie is null) { ctx.Response.StatusCode = 401; return; }
            ctx.Items[GebruikersOpslag.ContextSleutel] = sessie;
            try
            {
                var actiesRoute = pad == "/api/plugins/acties" || pad.StartsWith("/api/plugins/acties/", StringComparison.Ordinal);
                var pluginGebruikerRoute = PluginHulp.GebruikerPad(data, pad, ctx.Request.Method);
                var downloadOverzichtRoute = pad == "/api/download" && HttpMethods.IsGet(ctx.Request.Method);
                var gebruikerRoute = pad.StartsWith("/api/gebruikers", StringComparison.Ordinal) || pad.StartsWith("/api/plugins", StringComparison.Ordinal) && !actiesRoute && !pluginGebruikerRoute
                    || pad.StartsWith("/api/instellingen", StringComparison.Ordinal) || pad.StartsWith("/api/wachtwoorden", StringComparison.Ordinal)
                    || pad.StartsWith("/api/verbruik", StringComparison.Ordinal) || pad.StartsWith("/api/logboek", StringComparison.Ordinal)
                    || pad.StartsWith("/api/spots/geblokkeerd", StringComparison.Ordinal) || pad == "/api/spots/sync" && !HttpMethods.IsGet(ctx.Request.Method)
                    || pad.StartsWith("/api/plugin/", StringComparison.Ordinal) && !pluginGebruikerRoute;
                gebruikerRoute |= pad == "/api/bibliotheek/herstellen" || downloadOverzichtRoute;
                var eigenRoute = pad.StartsWith("/api/ik/", StringComparison.Ordinal) || pad.StartsWith("/api/sleutels", StringComparison.Ordinal) || pad.StartsWith("/api/meldingen", StringComparison.Ordinal);
                var gedeeld = pad.StartsWith("/api/spots", StringComparison.Ordinal) || pad.StartsWith("/api/nzb", StringComparison.Ordinal)
                    || pad.StartsWith("/api/stream", StringComparison.Ordinal) || pad.StartsWith("/api/download", StringComparison.Ordinal)
                    || pad.StartsWith("/api/bibliotheek", StringComparison.Ordinal) || pad.StartsWith("/api/sabnzbd", StringComparison.Ordinal)
                    || pad.StartsWith("/api/beschikbaarheid", StringComparison.Ordinal);
                // Elke aangemelde gebruiker mag zien of de server draait en welke versie.
                gedeeld |= actiesRoute || pluginGebruikerRoute || pad == "/api/health" && HttpMethods.IsGet(ctx.Request.Method);
                var streamId = pad.StartsWith("/api/stream/", StringComparison.Ordinal) ? Uri.UnescapeDataString(pad[12..].Split('/', StringSplitOptions.RemoveEmptyEntries)[0]) : null;
                var eigenSleutel = sessie.IsApiSleutel && sessie.Scope == ApiToegang.Scope;
                if (sessie.IsApiSleutel && !ApiToegang.Mag(ctx.Request, sessie.Scope, streamId, gedeeld && !gebruikerRoute)) { ctx.Response.StatusCode = 403; return; }
                // Een eigen API-sleutel geeft nooit meer dan een gewone gebruiker, ook niet van een beheerder.
                if ((eigenSleutel || sessie.Gebruiker.Rol != "beheerder") && (gebruikerRoute || !eigenRoute && !gedeeld)) { ctx.Response.StatusCode = 403; return; }
                await next();
            }
            finally { if (sessie.SessieHash is not null) System.Security.Cryptography.CryptographicOperations.ZeroMemory(sessie.SessieHash); }
        });
    }

    /// <summary>Zelfde host als de aanvraag; https mag ook als een proxy de TLS afhandelt en wij zelf http krijgen.</summary>
    private static bool EigenOorsprong(HttpRequest request)
    {
        var origin = request.Headers.Origin.ToString().TrimEnd('/');
        return string.Equals(origin, $"{request.Scheme}://{request.Host}", StringComparison.OrdinalIgnoreCase)
            || string.Equals(origin, $"https://{request.Host}", StringComparison.OrdinalIgnoreCase);
    }
}
