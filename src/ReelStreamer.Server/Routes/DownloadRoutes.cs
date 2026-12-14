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

internal static class DownloadRoutes
{
    public static void MapDownloadRoutes(this WebApplication app)
    {
        // Overzicht van alles wat de server heeft gedownload (pagina Downloaded).
        app.MapGet("/api/download", (DownloadBeheer beheer, NzbOpslag opslag, SpotIndex index) => new DownloadOverzicht(beheer.VrijeRuimte(),
            beheer.Ids().Where(NzbOpslag.GeldigId).Select(id =>
            {
                var status = beheer.Status(id) ?? new DownloadStatus("fout", 0, "Niet afgerond.");
                var bestanden = beheer.Bestanden(id);
                var spot = index.SpotVanNzb(id);
                var titel = spot is null ? null : index.TitelVan(spot)?.Titel;
                var (bytes, datum) = beheer.Omvang(id);
                return new DownloadItem(id, spot, titel ?? status.Video ?? bestanden.FirstOrDefault()?.Naam ?? opslag.Lees(id)?.Bestanden.FirstOrDefault()?.Bestandsnaam ?? id, bytes, datum, status, bestanden);
            }).OrderByDescending(i => i.Datum).ToList()));
        // Eerst downloaden, dan afspelen (gecomprimeerde releases). Wachtwoord zoals bij /api/stream.
        var dl = app.MapGroup("/api/download/{id}");
        dl.MapPost("", (string id, string? wachtwoord, bool? alles, HttpRequest req, NzbOpslag opslag, Verbindingen verbindingen, DownloadBeheer beheer, SpotVoorlader spots, SpotIndex index, InstellingenOpslag instellingen, BekendeWachtwoorden bekend, OpruimWorker opruimen, GebruikersOpslag users) =>
        {
            if (opslag.Lees(id) is not { } nzb) return Results.NotFound();
            if (!verbindingen.Ingesteld) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            var ww = req.Headers["X-Wachtwoord"].FirstOrDefault() ?? wachtwoord;
            if (beheer.Status(id) is null or { Fase: "fout" }) opruimen.Ruim(DownloadBeheer.Nodig(nzb));
            // Te weinig ruimte (5.16): niet beginnen; geef de beste andere versie die wel past (de client opent die).
            if (beheer.Status(id) is null or { Fase: "fout" } && DownloadBeheer.Nodig(nzb) is var nodig && beheer.VrijeRuimte() is var vrij && vrij < nodig)
                return Results.Json(new GeenRuimte($"Te weinig schijfruimte: {vrij >> 20} MB vrij, ongeveer {nodig >> 20} MB nodig.", nodig, vrij,
                    ReleaseKeuze.Alternatief(index, id, ReleaseVoorkeurRoutes.Van(req.HttpContext, users, instellingen), vrij, DownloadBeheer.Factor)), ServerJson.Default.GeenRuimte, statusCode: 507);
            var status = beheer.Start(id, nzb, WachtwoordKandidaten.MaakTot(bekend.Max, [ww, StreamSessies.WachtwoordUit(nzb)], WachtwoordKandidaten.UitTekst(spots.WachtwoordTekst(id)), bekend.Voor(id)), alles == true);
            return Results.Json(status, ServerJson.Default.DownloadStatus, statusCode: 202);
        });
        dl.MapGet("", (string id, DownloadBeheer beheer) =>
            NzbOpslag.GeldigId(id) && beheer.Status(id) is { } s ? Results.Ok(s) : Results.NotFound());
        dl.MapGet("/stream", (string id, DownloadBeheer beheer) =>
            NzbOpslag.GeldigId(id) && beheer.VideoPad(id) is { } pad
                ? Results.File(pad, NzbOpslag.ContentType(pad), enableRangeProcessing: true)
                : Results.NotFound());
        dl.MapGet("/bestanden", (string id, DownloadBeheer beheer) => beheer.Bestanden(id));
        // Alleen op volgnummer, en altijd als download: de browser mag de inhoud nooit zelf uitvoeren.
        dl.MapGet("/bestanden/{nr:int}", (string id, int nr, HttpContext ctx, DownloadBeheer beheer) =>
        {
            if (beheer.BestandPad(id, nr) is not { } pad) return Results.NotFound();
            ctx.Response.Headers.XContentTypeOptions = "nosniff";
            return Results.File(pad, "application/octet-stream", Path.GetFileName(pad), enableRangeProcessing: true);
        });
        // Alles of een selectie (?nr=0&nr=3) als één zip, zonder comprimeren en zonder tijdelijk bestand.
        dl.MapGet("/zip", (string id, int[] nr, string? naam, HttpContext ctx, DownloadBeheer beheer) =>
        {
            var gekozen = nr.Length == 0 ? beheer.Bestanden(id).Select(b => b.Nr) : nr.Distinct();
            var paden = gekozen.Select(n => beheer.BestandPad(id, n)).OfType<string>().ToList();
            if (paden.Count == 0) return Results.NotFound();
            var bestandsnaam = string.Concat((naam ?? "download").Split(Path.GetInvalidFileNameChars())).Trim() is { Length: > 0 } schoon ? schoon : "download";
            ctx.Response.Headers.XContentTypeOptions = "nosniff";
            if (ctx.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpBodyControlFeature>() is { } body) body.AllowSynchronousIO = true;   // zip sluit synchroon af
            return Results.Stream(async uit =>
            {
                using var zip = new System.IO.Compression.ZipArchive(uit, System.IO.Compression.ZipArchiveMode.Create, leaveOpen: true);
                var namen = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
                foreach (var pad in paden)
                {
                    var entry = Path.GetFileName(pad);
                    for (var i = 2; !namen.Add(entry); i++) entry = $"{Path.GetFileNameWithoutExtension(pad)} ({i}){Path.GetExtension(pad)}";
                    await using var van = File.OpenRead(pad);
                    await using var naar = zip.CreateEntry(entry, System.IO.Compression.CompressionLevel.NoCompression).Open();
                    await van.CopyToAsync(naar, ctx.RequestAborted);
                }
            }, "application/zip", bestandsnaam + ".zip");
        });
        dl.MapDelete("/bestanden/{nr:int}", (string id, int nr, string naam, DownloadBeheer beheer) =>
            NzbOpslag.GeldigId(id) && beheer.VerwijderBestand(id, nr, naam) ? Results.NoContent() : Results.NotFound());
        dl.MapDelete("", (string id, DownloadBeheer beheer) =>
        {
            if (!NzbOpslag.GeldigId(id)) return Results.NotFound();
            beheer.Verwijder(id);
            return Results.NoContent();
        });
    }
}
