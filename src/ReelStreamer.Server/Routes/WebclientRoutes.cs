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

internal static class WebclientRoutes
{
    public static void MapWebclientRoutes(this WebApplication app)
    {
        // Webclient meeleveren (4.3): staat er een map wwwroot naast de server (release/Docker), dan die serveren;
        // onbekende niet-API-paden krijgen index.html (routes van de webclient). Tijdens ontwikkelen draait Vite apart.
        var web = app.Configuration["Web"] ?? Path.Combine(AppContext.BaseDirectory, "wwwroot");
        if (File.Exists(Path.Combine(web, "index.html")))
        {
            var bestanden = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(web);
            app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = bestanden });
            app.UseStaticFiles(new StaticFileOptions
            {
                FileProvider = bestanden,
                OnPrepareResponse = antwoord =>
                {
                    if (antwoord.File.Name == "index.html") antwoord.Context.Response.Headers.CacheControl = "no-store";
                },
            });
            app.MapFallback(async ctx =>
            {
                if (ctx.Request.Path.StartsWithSegments("/api") || ctx.Request.Path.StartsWithSegments("/assets"))
                { ctx.Response.StatusCode = 404; return; }
                ctx.Response.Headers.CacheControl = "no-store";
                ctx.Response.ContentType = "text/html; charset=utf-8";
                await ctx.Response.SendFileAsync(bestanden.GetFileInfo("index.html"));
            });
        }
    }
}
