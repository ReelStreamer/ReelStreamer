using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

/// <summary>De afbeelding van een spot: eerst lokaal, anders van internet (TMDB), anders uit de spot zelf.</summary>
internal static class PosterRoutes
{
    private static readonly HttpClient Internet = new() { Timeout = TimeSpan.FromSeconds(10), MaxResponseContentBufferSize = 5 * 1024 * 1024 };

    public static void MapPosterRoutes(this WebApplication app) =>
        app.MapGet("/api/spots/{messageId}/poster", async (string messageId, HttpContext ctx, SpotIndex index, AfbeeldingCache cache,
            InstellingenOpslag opslag, Tmdb tmdb, Verbindingen verbindingen, CancellationToken ct) =>
        {
            if (index.TitelVan(messageId) is not { } spot) return Results.NotFound();
            var beeld = cache.Lokaal(messageId);
            if (beeld is null && spot.Categorie == 0 && opslag.LeesInstellingen().MetadataOfStandaard.Aan && tmdb.Ingesteld)
                beeld = await VanInternetAsync(messageId, spot.Titel, index, cache, tmdb, ct);
            try
            {
                if (beeld is null && verbindingen.Ingesteld) beeld = await cache.HaalAsync(messageId, null, ct);
            }
            catch (Exception e) when (e is NntpFout or IOException or System.Net.Sockets.SocketException) { return Results.StatusCode(502); }
            if (beeld is null) return Results.NotFound();
            ctx.Response.Headers.CacheControl = "public, max-age=86400";
            return Results.File(beeld.Pad, beeld.Type);
        });

    /// <summary>null bij geen match of een storing: dan volgt de afbeelding uit de spot.</summary>
    private static async Task<Afbeelding?> VanInternetAsync(string messageId, string titel, SpotIndex index, AfbeeldingCache cache, Tmdb tmdb, CancellationToken ct)
    {
        try
        {
            var poster = (await tmdb.ZoekAsync(titel, index.ImdbVan(messageId), ct))?.Poster;
            if (poster is null || !poster.StartsWith("https://image.tmdb.org/", StringComparison.Ordinal)) return null;
            return await cache.BewaarPosterAsync(messageId, await Internet.GetByteArrayAsync(poster, ct));
        }
        catch (Exception e) when (e is TmdbFout or HttpRequestException or IOException || e is OperationCanceledException && !ct.IsCancellationRequested)
        { return null; }
    }
}
