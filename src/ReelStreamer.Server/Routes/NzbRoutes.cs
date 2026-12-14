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

internal static class NzbRoutes
{
    public static void MapNzbRoutes(this WebApplication app)
    {
        // NZB uploaden (tot er een spotindex is) en streamen met HTTP Range.
        app.MapPost("/api/nzb", async (HttpRequest req, NzbOpslag opslag, CancellationToken ct) =>
        {
            if (req.ContentLength > NzbOpslag.MaxGrootte) return Results.StatusCode(413);
            using var buffer = new MemoryStream();
            await req.Body.CopyToAsync(buffer, ct);
            try
            {
                var (id, nzb) = opslag.Bewaar(buffer.ToArray());
                return Results.Ok(NzbInfo.Van(id, nzb));
            }
            catch (NzbFout e) { return Results.BadRequest(new Fouten(new() { ["nzb"] = e.Message })); }
        });
        app.MapGet("/api/nzb/{id}", (string id, NzbOpslag opslag, SpotIndex index) =>
            opslag.Lees(id) is { } nzb
                ? Results.Ok(NzbInfo.Van(id, nzb) with { Titel = index.SpotVanNzb(id) is { } spot ? index.TitelVan(spot)?.Titel : null })
                : Results.NotFound());
        app.MapGet("/api/nzb/{id}/bestand", (string id, NzbOpslag opslag) =>
            opslag.LeesBytes(id) is { } bytes ? Results.File(bytes, "application/x-nzb", $"{id}.nzb") : Results.NotFound());
    }
}
