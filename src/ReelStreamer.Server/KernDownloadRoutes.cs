using System.Text.Json.Serialization;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Plugins;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

public sealed record KernBestand(string Naam, string Pad, long Grootte);
public sealed record KernDownload(string Id, string Titel, List<KernBestand> Bestanden);

[JsonSourceGenerationOptions(System.Text.Json.JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(List<KernDownload>))]
[JsonSerializable(typeof(Melding))]
internal sealed partial class KernDownloadJson : JsonSerializerContext;

/// <summary>Kern-API voor plugins: afgeronde downloads met hun paden op de schijf (alleen met plugin-token).</summary>
public static class KernDownloadRoutes
{
    public static void MapKernDownloads(this WebApplication app)
    {
        app.MapGet("/api/kern/downloads", (HttpRequest req, PluginBeheer beheer, DownloadBeheer downloads, SpotIndex index) =>
        {
            if (!Toegestaan(req, beheer)) return Results.Unauthorized();
            var lijst = downloads.Ids().Where(ReelStreamer.Core.Streamen.NzbOpslag.GeldigId)
                // Zonder status is de download van vóór een herstart; met een andere fase loopt hij nog.
                .Where(id => downloads.Status(id) is null or { Fase: "klaar" })
                .Select(id => Lees(id, downloads, index)).Where(d => d.Bestanden.Count > 0).ToList();
            return Results.Json(lijst, KernDownloadJson.Default.ListKernDownload);
        });
        // De plugin meldt dat hij de bestanden gaat verplaatsen: zolang niet automatisch opruimen.
        app.MapPost("/api/kern/downloads/{id}/bezet", (string id, HttpRequest req, PluginBeheer beheer, DownloadGebruik gebruik) =>
        {
            if (!Toegestaan(req, beheer)) return Results.Unauthorized();
            gebruik.Bescherm(id, TimeSpan.FromHours(6));
            return Results.Json(new Melding("Bezet."), KernDownloadJson.Default.Melding);
        });
        // Na het wegzetten van de bestanden: alleen een lege download wordt echt gewist.
        app.MapPost("/api/kern/downloads/{id}/opruimen", (string id, HttpRequest req, PluginBeheer beheer, DownloadBeheer downloads) =>
        {
            if (!Toegestaan(req, beheer)) return Results.Unauthorized();
            if (!ReelStreamer.Core.Streamen.NzbOpslag.GeldigId(id)) return Results.NotFound();
            var leeg = downloads.Bestanden(id).Count == 0;
            if (leeg) downloads.Verwijder(id);
            return Results.Json(new Melding(leeg ? "Opgeruimd." : "Er staan nog bestanden in de download."), KernDownloadJson.Default.Melding);
        });
    }

    private static bool Toegestaan(HttpRequest req, PluginBeheer beheer)
        => beheer.VanToken(req.Headers["X-Plugin-Token"].FirstOrDefault()) is not null;

    private static KernDownload Lees(string id, DownloadBeheer downloads, SpotIndex index)
    {
        var bestanden = downloads.Bestanden(id)
            .Select(b => downloads.BestandPad(id, b.Nr) is { } pad ? new KernBestand(b.Naam, pad, b.Grootte) : null)
            .OfType<KernBestand>().ToList();
        var titel = index.SpotVanNzb(id) is { } spot ? index.TitelVan(spot)?.Titel : null;
        var grootste = bestanden.MaxBy(b => b.Grootte)?.Naam;
        return new KernDownload(id, titel ?? (grootste is null ? id : Path.GetFileNameWithoutExtension(grootste)), bestanden);
    }
}
