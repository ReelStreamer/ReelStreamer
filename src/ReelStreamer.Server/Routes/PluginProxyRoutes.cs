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

internal static class PluginProxyRoutes
{
    public static void MapPluginProxyRoutes(this WebApplication app, string data)
    {
        // Doorsturen naar de plugin: /api/plugin/<id>/<pad> → http://127.0.0.1:<poort>/<pad>. Alleen het nodige meesturen.
        var pluginHttp = new HttpClient(new SocketsHttpHandler { AllowAutoRedirect = false, UseCookies = false }) { Timeout = TimeSpan.FromMinutes(10) };
        app.Map("/api/plugin/{id}/{**pad}", async (string id, string? pad, HttpContext ctx, PluginBeheer beheer) =>
        {
            if (beheer.Adres(id) is not { } basis) { ctx.Response.StatusCode = 503; return; }
            // Bestanden uploaden voor een spot mag groot zijn (route is alleen voor beheerders).
            if (id == "spottoevoegen" && pad == "publiceren" && ctx.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } grens)
                grens.MaxRequestBodySize = null;
            using var vraag = new HttpRequestMessage(new HttpMethod(ctx.Request.Method), new Uri(basis, (pad ?? "") + ctx.Request.QueryString));
            if (ctx.Request.ContentLength > 0 || ctx.Request.Headers.TransferEncoding.Count > 0)
            {
                vraag.Content = new StreamContent(ctx.Request.Body);
                if (ctx.Request.ContentType is { } ct) vraag.Content.Headers.TryAddWithoutValidation("Content-Type", ct);
            }
            foreach (var k in new[] { "Accept", "Accept-Language", "Range" })
                if (ctx.Request.Headers.TryGetValue(k, out var w)) vraag.Headers.TryAddWithoutValidation(k, (IEnumerable<string>)w!);
            if (PluginHulp.GebruikerPad(data, ctx.Request.Path, ctx.Request.Method))
            {
                var user = ctx.Items[GebruikersOpslag.ContextSleutel] as GebruikerSessie;
                var users = ctx.RequestServices.GetRequiredService<GebruikersOpslag>();
                vraag.Headers.TryAddWithoutValidation("X-NZB-Gebruiker-Id", (users.AccountsAan ? user?.Gebruiker.Id : 0)?.ToString(System.Globalization.CultureInfo.InvariantCulture) ?? "0");
            }
            using var antwoord = await pluginHttp.SendAsync(vraag, HttpCompletionOption.ResponseHeadersRead, ctx.RequestAborted);
            ctx.Response.StatusCode = (int)antwoord.StatusCode;
            foreach (var (k, w) in antwoord.Content.Headers) if (k is "Content-Type" or "Content-Length" or "Content-Range" or "Content-Disposition") ctx.Response.Headers[k] = w.ToArray();
            foreach (var (k, w) in antwoord.Headers) if (k is "Accept-Ranges" or "Cache-Control") ctx.Response.Headers[k] = w.ToArray();
            await antwoord.Content.CopyToAsync(ctx.Response.Body, ctx.RequestAborted);
        });
        // Plugininstellingen (3.1): formulier volgens het schema in plugin.json; geheimen nooit terug naar de client.
        PluginManifest? Plugin(string id) => PluginHulp.Zoek(data, id);
        app.MapGet("/api/plugins/acties", (PluginBeheer beheer, HttpContext ctx, GebruikersOpslag users) => beheer.Draaiende().Where(x => !users.AccountsAan || ctx.Items[GebruikersOpslag.ContextSleutel] is not GebruikerSessie s || PluginHulp.KnopAan(x.Manifest, s.Gebruiker.Id, users)).SelectMany(x => (x.Manifest.Acties ?? []).Where(a => !users.AccountsAan || a.Rol == "gebruiker" || ((GebruikerSessie?)ctx.Items[GebruikersOpslag.ContextSleutel])?.Gebruiker.Rol == "beheerder").Select(a => new PluginActieClient(x.Manifest.Id, a.Id, a.Label, a.Icoon, a.Bij, a.Categorieen, a.Rol))).ToList());
        app.MapPost("/api/plugins/acties/{plugin}/{actie}", async (string plugin, string actie, ActieVerzoek v, HttpContext ctx, PluginBeheer beheer, GebruikersOpslag users, CancellationToken ct) =>
        {
            var m = Plugin(plugin);
            var spec = m?.Acties?.FirstOrDefault(a => a.Id == actie);
            if (spec is null || beheer.Adres(plugin) is not { } adres) return Results.NotFound();
            if (users.AccountsAan && spec.Rol == "beheerder" && ((GebruikerSessie?)ctx.Items[GebruikersOpslag.ContextSleutel])?.Gebruiker.Rol != "beheerder") return Results.StatusCode(403);
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct); timeout.CancelAfter(TimeSpan.FromSeconds(5));
            try { using var antwoord = await pluginHttp.PostAsJsonAsync(new Uri(adres, "actie/" + Uri.EscapeDataString(actie)), v, ServerJson.Default.ActieVerzoek, timeout.Token); var body = await antwoord.Content.ReadFromJsonAsync(ServerJson.Default.ActieAntwoord, ct); return Results.Json(body ?? new ActieAntwoord("Plugin gaf geen antwoord."), ServerJson.Default.ActieAntwoord, statusCode: (int)antwoord.StatusCode); }
            catch (Exception e) when (e is HttpRequestException or TaskCanceledException) { return Results.Json(new ActieAntwoord("Plugin is niet bereikbaar."), ServerJson.Default.ActieAntwoord, statusCode: 502); }
        });
        app.MapGet("/api/plugins/{id}/instellingen", (string id, PluginInstellingen opslag) =>
            Plugin(id) is { } m ? Results.Ok(opslag.VoorClient(m)) : Results.NotFound());
        app.MapPut("/api/plugins/{id}/instellingen", (string id, Dictionary<string, JsonElement> invoer, PluginInstellingen opslag) =>
        {
            if (Plugin(id) is not { } m) return Results.NotFound();
            var fouten = opslag.Bewaar(m, invoer);
            return fouten.Count > 0 ? Results.BadRequest(new Fouten(fouten)) : Results.NoContent();
        });
    }
}
