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
        app.MapPost("/api/bibliotheek/herstellen", (HttpContext ctx, GebruikersOpslag users, InstellingenOpslag settings, ReelStreamer.Core.Bibliotheek.StrmBibliotheek bib) =>
        {
            var config = settings.LeesInstellingen().BibliotheekOfStandaard;
            if (!config.Ingesteld) return Results.Conflict(new Melding("Stel eerst de bibliotheekmap en het serveradres in."));
            var uid = ((GebruikerSessie)ctx.Items[GebruikersOpslag.ContextSleutel]!).Gebruiker.Id;
            try
            {
                var aantal = bib.VernieuwStreamAdressen(config.Map!, id =>
                {
                    var sleutel = users.VervangBibliotheekSleutel(uid, id).Sleutel;
                    return config.BasisUrl!.TrimEnd('/') + "/api/stream/" + Uri.EscapeDataString(id) + "?sleutel=" + Uri.EscapeDataString(sleutel);
                });
                return Results.Ok(new BibliotheekHerstel(aantal));
            }
            catch (IOException e) { return Results.Problem("Kan de bibliotheekbestanden niet herschrijven: " + e.Message, statusCode: 500); }
            catch (UnauthorizedAccessException e) { return Results.Problem("Geen toegang tot de bibliotheekmap: " + e.Message, statusCode: 500); }
        });

        // Webclient meeleveren (4.3): staat er een map wwwroot naast de server (release/Docker), dan die serveren;
        // onbekende niet-API-paden krijgen index.html (routes van de webclient). Tijdens ontwikkelen draait Vite apart.
        var web = app.Configuration["Web"] ?? Path.Combine(AppContext.BaseDirectory, "wwwroot");
        if (File.Exists(Path.Combine(web, "index.html")))
        {
            var bestanden = new Microsoft.Extensions.FileProviders.PhysicalFileProvider(web);
            app.UseDefaultFiles(new DefaultFilesOptions { FileProvider = bestanden });
            app.UseStaticFiles(new StaticFileOptions { FileProvider = bestanden });
            app.MapFallback(async ctx =>
            {
                if (ctx.Request.Path.StartsWithSegments("/api")) { ctx.Response.StatusCode = 404; return; }
                ctx.Response.ContentType = "text/html; charset=utf-8";
                await ctx.Response.SendFileAsync(bestanden.GetFileInfo("index.html"));
            });
        }
    }
}
