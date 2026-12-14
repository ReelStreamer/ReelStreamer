using System.Net;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

/// <summary>Titel op de personenpagina; zonder eigen spot is MessageId leeg (grijs in de app).</summary>
internal sealed record PersoonTitel(string Titel, int? Jaar, string? Poster, double? Waardering, string? MessageId);
internal sealed record PersoonPagina(string Naam, string? Foto, string? Biografie, string? Geboren, string? Overleden, string? Geboorteplaats, PersoonTitel[] BekendVan);

internal static class PersoonRoutes
{
    public static void MapPersoonRoutes(this WebApplication app)
    {
        app.MapGet("/api/personen/{id:long}", async (long id, SpotIndex index, InstellingenOpslag opslag, Tmdb tmdb, CancellationToken ct) =>
        {
            if (!opslag.LeesInstellingen().MetadataOfStandaard.Aan || !tmdb.Ingesteld)
                return Results.Json(new Melding("Posters staan uit of er is geen TMDB-sleutel."), ServerJson.Default.Melding, statusCode: 503);
            try
            {
                var p = await tmdb.PersoonAsync(id, ct);
                var titels = p.BekendVan.Select(v => new PersoonTitel(v.Titel, v.Jaar, v.Poster, v.Waardering,
                    Tmdb.InEigenSpots([v], index).FirstOrDefault()?.MessageId)).ToArray();
                return Results.Ok(new PersoonPagina(p.Naam, p.Foto, p.Biografie, p.Geboren, p.Overleden, p.Geboorteplaats, titels));
            }
            catch (TmdbFout e) when (e.Status == HttpStatusCode.Unauthorized)
            { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 503); }
            catch (TmdbFout e) when (e.Status == HttpStatusCode.NotFound) { return Results.NotFound(); }
            catch (Exception e) when (e is TmdbFout or HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
            { return Results.Json(new Melding("TMDB niet bereikbaar."), ServerJson.Default.Melding, statusCode: 502); }
        });
    }
}
