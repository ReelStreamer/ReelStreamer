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

internal static class OndertitelRoutes
{
    public static void MapOndertitelRoutes(this WebApplication app, Lazy<string?> ffprobe, Lazy<string?> ffmpegOndertitels)
    {
        // Ondertitels uit de release (5.6): losse .srt/.vtt in de NZB, als WebVTT voor <track>.
        app.MapGet("/api/nzb/{id}/ondertitels", (string id, NzbOpslag opslag) =>
            opslag.Lees(id) is { } nzb ? Results.Ok(ReelStreamer.Core.Streamen.Ondertitels.Lijst(nzb)) : Results.NotFound());
        // Moviehash van de video (5.6): voor ondertitels die precies bij dit bestand passen. Leest maar 128 KB.
        app.MapGet("/api/nzb/{id}/moviehash", async (string id, string? bestand, HttpRequest req, NzbOpslag opslag, Verbindingen verbindingen, StreamSessies sessies, SpotVoorlader spots, BekendeWachtwoorden bekend, CancellationToken ct) =>
        {
            if (opslag.Lees(id) is not { } nzb) return Results.NotFound();
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            try
            {
                var (stroom, _) = await sessies.OpenAsync(id, nzb, bestand, req.Headers["X-Wachtwoord"].FirstOrDefault(), ct, spots.WachtwoordTekst(id), bekend.Voor(id), bekend.Max);
                await using (stroom)
                    return await ReelStreamer.Core.Streamen.MovieHash.BerekenAsync(stroom, ct) is { } h ? Results.Ok(new MovieHashAntwoord(h, stroom.Length)) : Results.NotFound();
            }
            catch (RarWachtwoordNodig e) { return Results.Json(new Melding(e.Message, WachtwoordNodig: true), ServerJson.Default.Melding, statusCode: 409); }
            catch (Exception e) when (e is GeenVideo or NotSupportedException) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 409); }
            catch (Exception e) when (e is NntpFout or IOException or InvalidDataException) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapGet("/api/nzb/{id}/ondertitel", async (string id, string bestand, NzbOpslag opslag, Verbindingen verbindingen, CancellationToken ct) =>
        {
            if (opslag.Lees(id) is not { } nzb) return Results.NotFound();
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            try
            {
                return await ReelStreamer.Core.Streamen.Ondertitels.AlsVttAsync(nzb, bestand, verbindingen.Stream, ct) is { } vtt
                    ? Results.Text(vtt, "text/vtt; charset=utf-8") : Results.NotFound();
            }
            catch (Exception e) when (e is NntpFout or IOException) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
        // Alle ondertitels bij één release. De route valt onder dezelfde releasegebonden stream-sleutel als de video.
        app.MapGet("/api/stream/{id}/ondertitels", async (string id, NzbOpslag opslag, DownloadBeheer beheer, CancellationToken ct) =>
        {
            if (!NzbOpslag.GeldigId(id) || opslag.Lees(id) is not { } nzb) return Results.NotFound();
            var aanbod = new List<OndertitelAanbod>();
            foreach (var o in Ondertitels.Lijst(nzb))
                aanbod.Add(new($"los:{o.Bestand}", "los", o.Bestand, o.Taal, o.Label, $"/api/stream/{Uri.EscapeDataString(id)}/ondertitel/los?bestand={Uri.EscapeDataString(o.Bestand)}"));
            foreach (var o in beheer.OndertitelBestanden(id))
            {
                var info = Ondertitels.Maak(o.Naam);
                aanbod.Add(new($"archief:{o.Nr}", "archief", o.Naam, info.Taal, info.Label, $"/api/stream/{Uri.EscapeDataString(id)}/ondertitel/archief/{o.Nr}"));
            }
            if (beheer.VideoPad(id) is { } video && ffprobe.Value is { } probe)
            {
                try
                {
                    foreach (var o in await IngebouwdeOndertitels.LijstAsync(video, probe, ct).ConfigureAwait(false))
                        aanbod.Add(new($"ingebouwd:{o.Nr}", "ingebouwd", null, o.Taal, o.Label, $"/api/stream/{Uri.EscapeDataString(id)}/ondertitel/spoor/{o.Nr}"));
                }
                catch (Exception e) when (e is IOException or InvalidDataException or JsonException) { }
            }
            return Results.Json(aanbod.OrderBy(o => o.Taal == "nl" ? 0 : o.Taal == "en" ? 1 : 2)
                .ThenBy(o => o.Bron == "ingebouwd" ? 0 : 1).ToList(), ServerJson.Default.ListOndertitelAanbod);
        });
        app.MapGet("/api/stream/{id}/ondertitel/los", async (string id, string bestand, NzbOpslag opslag, Verbindingen verbindingen, CancellationToken ct) =>
        {
            if (!NzbOpslag.GeldigId(id) || opslag.Lees(id) is not { } nzb) return Results.NotFound();
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            try { return await Ondertitels.AlsVttAsync(nzb, bestand, verbindingen.Stream, ct).ConfigureAwait(false) is { } vtt ? Results.Text(vtt, "text/vtt; charset=utf-8") : Results.NotFound(); }
            catch (Exception e) when (e is NntpFout or IOException) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapGet("/api/stream/{id}/ondertitel/archief/{nr:int}", async (string id, int nr, DownloadBeheer beheer, CancellationToken ct) =>
        {
            if (!NzbOpslag.GeldigId(id) || beheer.BestandPad(id, nr) is not { } pad) return Results.NotFound();
            return await Ondertitels.AlsVttUitBestandAsync(pad, ct).ConfigureAwait(false) is { } vtt ? Results.Text(vtt, "text/vtt; charset=utf-8") : Results.NotFound();
        });
        app.MapGet("/api/stream/{id}/ondertitel/spoor/{nr:int}", async (string id, int nr, DownloadBeheer beheer, CancellationToken ct) =>
        {
            if (!NzbOpslag.GeldigId(id) || beheer.VideoPad(id) is not { } video || ffmpegOndertitels.Value is not { } ffmpeg || ffprobe.Value is null) return Results.NotFound();
            try { return await IngebouwdeOndertitels.AlsVttAsync(video, nr, ffmpeg, ct).ConfigureAwait(false) is { } vtt ? Results.Text(vtt, "text/vtt; charset=utf-8") : Results.NotFound(); }
            catch (Exception e) when (e is IOException or InvalidDataException or JsonException) { return Results.Json(new Melding("Het ingebouwde ondertitelspoor kon niet worden gelezen."), ServerJson.Default.Melding, statusCode: 502); }
        });
    }
}
