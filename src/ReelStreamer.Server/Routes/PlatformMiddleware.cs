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

internal static class PlatformMiddleware
{
    public static void MapPlatformMiddleware(this WebApplication app)
    {
        app.UseSwaggerUI(o =>
        {
            o.RoutePrefix = "api/docs";
            o.SwaggerEndpoint("/api/openapi.json", "ReelStreamer API");
            o.DocumentTitle = "ReelStreamer API";
            o.IndexStream = () => new MemoryStream(System.Text.Encoding.UTF8.GetBytes("""
                <!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>ReelStreamer API</title><link rel="stylesheet" href="./swagger-ui.css"></head><body><div id="swagger-ui"></div><script src="./swagger-ui-bundle.js"></script><script src="./swagger-ui-standalone-preset.js"></script><script>window.onload=()=>{window.ui=SwaggerUIBundle({url:"/api/openapi.json",dom_id:"#swagger-ui",deepLinking:true,presets:[SwaggerUIBundle.presets.apis,SwaggerUIStandalonePreset],plugins:[SwaggerUIBundle.plugins.DownloadUrl],layout:"StandaloneLayout",validatorUrl:null})}</script></body></html>
                """));
        });

        app.UseDownloadGebruik();

        // Leg trage API-aanroepen vast zonder querystrings of streamverkeer in het logboek op te nemen.
        app.Use(async (ctx, next) =>
        {
            var pad = ctx.Request.Path.Value ?? "";
            if (!pad.StartsWith("/api/", StringComparison.Ordinal) || pad.StartsWith("/api/stream/", StringComparison.Ordinal))
            { await next(); return; }
            var klok = Stopwatch.StartNew();
            try { await next(); }
            finally
            {
                klok.Stop();
                if (klok.Elapsed >= TimeSpan.FromSeconds(1))
                {
                    var route = (ctx.GetEndpoint() as RouteEndpoint)?.RoutePattern.RawText ?? "onbekende route";
                    ctx.RequestServices.GetRequiredService<ILoggerFactory>().CreateLogger("Performance")
                        .LogWarning("Trage API-aanroep: {Methode} {Route} gaf HTTP {Status} in {DuurMs} ms", ctx.Request.Method, route, ctx.Response.StatusCode, klok.ElapsedMilliseconds);
                }
            }
        });

        app.Use(async (ctx, next) =>
        {
            var pad = ctx.Request.Path.Value ?? "";
            var delen = pad.Split('/', StringSplitOptions.RemoveEmptyEntries);
            var stream = ctx.Request.Path.StartsWithSegments("/api/stream")
                || delen.Length >= 4 && delen[0] == "api" && delen[1] == "download" && (delen[3] is "stream" or "zip");
            if (!stream) { await next(); return; }
            var bewaking = ctx.RequestServices.GetRequiredService<ActieveStreams>();
            if (!bewaking.ProbeerStarten())
            {
                ctx.Response.StatusCode = StatusCodes.Status503ServiceUnavailable;
                ctx.Response.Headers["Retry-After"] = "15";
                await ctx.Response.WriteAsync("ReelStreamer wordt bijgewerkt. Probeer het zo opnieuw.", ctx.RequestAborted);
                return;
            }
            try { await next(); }
            finally { bewaking.Stoppen(); }
        });

        app.Use(async (ctx, next) =>
        {
            var path = ctx.Request.Path.Value ?? "";
            var parts = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
            string? soort = null; string? id = null;
            if (parts.Length >= 3 && parts[0] == "api" && parts[1] == "stream") { soort = "stream"; id = parts[2]; }
            else if (parts.Length >= 4 && parts[0] == "api" && parts[1] == "download" && (parts[3] is "stream" or "zip" || parts[3] == "bestanden" && parts.Length == 5)) { soort = "download"; id = parts[2]; }
            else if (parts.Length == 4 && parts[0] == "api" && parts[1] == "nzb" && parts[3] == "bestand") { soort = "nzb"; id = parts[2]; }
            if (soort is null || id is null) { await next(); return; }
            var verbruik = ctx.RequestServices.GetRequiredService<VerbruikOpslag>();
            // Alleen de film zelf (ook als hij eerst wordt uitgepakt), niet de ondertitels die onder hetzelfde pad zitten.
            var film = soort == "stream" && ctx.Request.Method == HttpMethods.Get && (parts.Length == 3 || parts[3] is "live" or "download");
            var verkeer = ctx.RequestServices.GetRequiredService<StreamVerkeer>();
            using var kijkt = film ? verkeer.Open(id) : null;
            var body = ctx.Response.Body;
            var teller = new TelResponseStream(body, aantal =>
            {
                if (ctx.Response.StatusCode is < 200 or >= 300) return;
                verbruik.BytesVerzonden(aantal);
                if (film) verkeer.Verzonden(id, aantal);
            });
            ctx.Response.Body = teller;
            var begin = DateTimeOffset.Now.ToUnixTimeMilliseconds();
            using var flushStop = new CancellationTokenSource();
            var flush = Task.Run(async () =>
            {
                try { while (true) { await Task.Delay(TimeSpan.FromSeconds(2), flushStop.Token); Bewaar(); } }
                catch (OperationCanceledException) { }
            });
            void Bewaar()
            {
                var delta = teller.NeemNieuweBytes();
                if (ctx.Response.StatusCode is >= 200 and < 300 && delta > 0)
                {
                    try
                    {
                        var index = ctx.RequestServices.GetRequiredService<SpotIndex>();
                        var spot = index.SpotVanNzb(id);
                        var title = spot is null ? "" : index.TitelVan(spot)?.Titel ?? "";
                        var user = (ctx.Items[GebruikersOpslag.ContextSleutel] as GebruikerSessie)?.Gebruiker.Naam ?? "";
                        var nu = DateTimeOffset.Now.ToUnixTimeMilliseconds();
                        verbruik.VoegToe(soort,id,title,user,delta,begin,nu);
                    }
                    catch (Exception) { }
                }
            }
            try { await next(); }
            finally
            {
                flushStop.Cancel(); await flush;
                ctx.Response.Body = body;
                Bewaar();
            }
        });
    }
}
