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

internal static class StreamRoutes
{
    public static void MapStreamRoutes(this WebApplication app)
    {
        // Echte inhoud van een RAR-archief (namen uit het eerste volume). Het wachtwoord gaat nooit mee terug.
        app.MapGet("/api/nzb/{id}/inhoud", async (string id, HttpRequest req, NzbOpslag opslag, Verbindingen verbindingen, StreamSessies sessies, SpotVoorlader spots, BekendeWachtwoorden bekend, CancellationToken ct) =>
        {
            if (opslag.Lees(id) is not { } nzb) return Results.NotFound();
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            try
            {
                var namen = await sessies.InhoudAsync(nzb, req.Headers["X-Wachtwoord"].FirstOrDefault(), ct, spots.WachtwoordTekst(id), bekend.Voor(id), bekend.Max);
                return Results.Ok(new ArchiefInhoud(namen));
            }
            catch (RarWachtwoordNodig e) { return Results.Json(new Melding(e.Message, WachtwoordNodig: true), ServerJson.Default.Melding, statusCode: 409); }
            catch (Exception e) when (e is GeenVideo or NotSupportedException) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 409); }
            catch (Exception e) when (e is NntpFout or IOException or InvalidDataException) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });

        // wachtwoord: ?wachtwoord= (of header X-Wachtwoord, blijft uit logs/geschiedenis); anders uit de NZB-metadata.
        app.MapGet("/api/stream/{id}", async (string id, string? bestand, string? wachtwoord, HttpRequest req, NzbOpslag opslag, Verbindingen verbindingen, StreamSessies sessies, SpotVoorlader spots, BekendeWachtwoorden bekend, CancellationToken ct) =>
        {
            if (opslag.Lees(id) is not { } nzb) return Results.NotFound();
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            var ww = req.Headers["X-Wachtwoord"].FirstOrDefault() ?? wachtwoord;
            try
            {
                var (stroom, info) = await sessies.OpenAsync(id, nzb, bestand, ww, ct, spots.WachtwoordTekst(id), bekend.Voor(id), bekend.Max);
                bekend.Werkte(id, info.Wachtwoord);
                return Results.Stream(stroom, NzbOpslag.ContentType(info.Naam), enableRangeProcessing: true);
            }
            catch (GeenVideo e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 409); }
            catch (RarWachtwoordNodig e) { return Results.Json(new Melding(e.Message, WachtwoordNodig: true), ServerJson.Default.Melding, statusCode: 409); }
            catch (NotSupportedException e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 409); }
            catch (InvalidDataException e) { return Results.Json(new Melding($"RAR-archief: {e.Message}"), ServerJson.Default.Melding, statusCode: 502); }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Results.Json(new Melding("De newsserver reageerde niet binnen de ingestelde tijd."), ServerJson.Default.Melding, statusCode: 504); }
            catch (IOException e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
            catch (NntpFout e) { return Results.Json(new Melding($"Newsserver: {e.Message}"), ServerJson.Default.Melding, statusCode: 502); }
        });
        // De film terwijl hij nog wordt uitgepakt; is hij klaar, dan gewoon het bestand. Verder vooruit wacht tot dat stuk er is.
        app.MapGet("/api/stream/{id}/live", (string id, HttpRequest req, DownloadBeheer beheer) =>
        {
            if (!NzbOpslag.GeldigId(id)) return Results.NotFound();
            if (beheer.VideoPad(id) is { } pad) return Results.File(pad, NzbOpslag.ContentType(pad), enableRangeProcessing: true);
            if (beheer.Groeiend(id) is not { } video) return Results.NotFound();
            if (req.GetTypedHeaders().Range?.Ranges.FirstOrDefault() is { } r && (r.From is not { } van || !video.WachtBijVooruitzoeken && van > video.Geschreven))
                return Results.StatusCode(StatusCodes.Status416RangeNotSatisfiable);
            return Results.Stream(video.Open(), NzbOpslag.ContentType(video.Pad), enableRangeProcessing: true);
        });
        app.MapGet("/api/stream/{id}/download/{nr:int}",(string id,int nr,DownloadBeheer beheer)=>
            NzbOpslag.GeldigId(id)&&beheer.BestandPad(id,nr) is { } pad?Results.File(pad,NzbOpslag.ContentType(pad),enableRangeProcessing:true):Results.NotFound());

        // Omzetten voor de browser (5.2): MP4 met AAC. ?start=seconden om door te spoelen. Bron = eigen /api/stream via
        // loopback (ffmpeg zoekt dan zelf met Range); zonder echte poort (tests) via stdin vanaf het begin.
        var omzetter = new Lazy<Omzetter?>(Omzetter.Zoek);
        app.MapGet("/api/stream/{id}/mp4", async (string id, string? bestand, string? wachtwoord, double? start, HttpContext ctx, NzbOpslag opslag, Verbindingen verbindingen, StreamSessies sessies, SpotVoorlader spots, BekendeWachtwoorden bekend, ILogger<Omzetter> logger, VideoOmzettingStatus videoStatus, InstellingenOpslag instellingen, CancellationToken ct) =>
        {
            if (opslag.Lees(id) is not { } nzb) return Results.NotFound();
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            if (omzetter.Value is not { } o) return Results.Json(new Melding("ffmpeg ontbreekt; zet het in tools/ of installeer het."), ServerJson.Default.Melding, statusCode: 501);
            var ww = ctx.Request.Headers["X-Wachtwoord"].FirstOrDefault() ?? wachtwoord;
            Stream stroom;
            try { (stroom, var info) = await sessies.OpenAsync(id, nzb, bestand, ww, ct, spots.WachtwoordTekst(id), bekend.Voor(id), bekend.Max); bekend.Werkte(id, info.Wachtwoord); }      // fouten (wachtwoord, gecomprimeerd) als JSON
            catch (RarWachtwoordNodig e) { return Results.Json(new Melding(e.Message, WachtwoordNodig: true), ServerJson.Default.Melding, statusCode: 409); }
            catch (Exception e) when (e is GeenVideo or NotSupportedException) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 409); }
            catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Results.Json(new Melding("De newsserver reageerde niet binnen de ingestelde tijd."), ServerJson.Default.Melding, statusCode: 504); }
            catch (TimeoutException) { return Results.Json(new Melding("De newsserver reageerde niet binnen de ingestelde tijd."), ServerJson.Default.Melding, statusCode: 504); }
            catch (Exception e) when (e is IOException or NntpFout) { return Results.Json(new Melding($"Newsserver: {e.Message}"), ServerJson.Default.Melding, statusCode: 502); }

            string? url = null;
            if (LoopbackAdres(ctx) is { } lus)
            {
                await stroom.DisposeAsync();
                stroom = Stream.Null;
                url = $"{lus}/api/stream/{id}" + (bestand is null ? "" : "?bestand=" + Uri.EscapeDataString(bestand));
            }
            var headers = StreamAuthenticatie.MaakKoppen(ctx.Request, ww);
            var maxBitrateKbps = instellingen.LeesInstellingen().TranscodeOfStandaard.MaxBitrateKbps;
            return Results.Stream(async uit =>
            {
                await using (stroom) await o.ZetOmAsync(url, url is null ? stroom : null, start ?? 0, headers, uit,
                    bericht => { videoStatus.Bewaar(bericht); logger.LogInformation("{VideoOmzetting}", bericht); }, ct, maxBitrateKbps);
            }, "video/mp4");
        });

        // Gedownloade video die de browser niet aankan (Xvid-AVI, WMV): vanaf schijf omzetten. ?nr= kiest een bestand.
        app.MapGet("/api/download/{id}/mp4", (string id, int? nr, double? start, DownloadBeheer beheer, ILogger<Omzetter> logger, VideoOmzettingStatus videoStatus, CancellationToken ct) =>
        {
            if (!NzbOpslag.GeldigId(id) || (nr is { } n ? beheer.BestandPad(id, n) : beheer.VideoPad(id)) is not { } pad) return Results.NotFound();
            if (omzetter.Value is not { } o) return Results.Json(new Melding("ffmpeg ontbreekt; zet het in tools/ of installeer het."), ServerJson.Default.Melding, statusCode: 501);
            return Results.Stream(uit => o.ZetOmAsync(pad, null, start ?? 0, new Dictionary<string, string>(), uit,
                bericht => { videoStatus.Bewaar(bericht); logger.LogInformation("{VideoOmzetting}", bericht); }, ct), "video/mp4");
        });

        static string? LoopbackAdres(HttpContext ctx)
        {
            if (ctx.Connection.LocalPort == 0) return null;                  // TestServer: geen echte poort
            var http = ctx.RequestServices.GetService<Microsoft.AspNetCore.Hosting.Server.IServer>()?.Features
                .Get<Microsoft.AspNetCore.Hosting.Server.Features.IServerAddressesFeature>()?.Addresses
                .FirstOrDefault(a => a.StartsWith("http://", StringComparison.Ordinal));
            if (http is null) return null;
            var poort = http[(http.LastIndexOf(':') + 1)..].TrimEnd('/');
            return int.TryParse(poort, out var p) ? $"http://127.0.0.1:{p}" : null;
        }
    }
}
