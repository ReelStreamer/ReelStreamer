using System.Text.Json.Serialization;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

[JsonSourceGenerationOptions(System.Text.Json.JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(SerieLijst))]
[JsonSerializable(typeof(List<AfleveringSpot>))]
internal sealed partial class SerieJson : JsonSerializerContext;

public static class SerieRoutes
{
    private static readonly TimeSpan MaxLezen = TimeSpan.FromSeconds(20);

    // Iemand opent deze serie: niet op de achtergrondtaak wachten. Wat niet op tijd lukt, komt later.
    private static async Task LeesNuAsync(List<AfleveringSpot> pakketten, PakketLezer lezer, CancellationToken ct)
    {
        if (pakketten.Count == 0) return;
        using var grens = CancellationTokenSource.CreateLinkedTokenSource(ct);
        grens.CancelAfter(MaxLezen);
        try { await lezer.LeesAsync(pakketten, grens.Token); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { }
        catch (Exception e) when (e is NntpFout or IOException or System.Net.Sockets.SocketException or System.Security.Authentication.AuthenticationException) { }
    }

    public static void MapSeries(this WebApplication app)
    {
        app.MapGet("/api/spots/series", (string? q, int? pagina, SpotIndex index) =>
            Results.Json(index.Series(q, pagina ?? 1, 48), SerieJson.Default.SerieLijst));
        app.MapGet("/api/spots/series/afleveringen", async (string sleutel, bool? keuze, SpotIndex index, Verbindingen verbindingen, PakketLezer lezer, CancellationToken ct) =>
        {
            var spots = index.Afleveringen(sleutel);
            if (keuze == true)
            {
                if (verbindingen.Ingesteld) await LeesNuAsync(index.PakkettenTeLezen(spots), lezer, ct);
                spots = index.Keuze(spots);
            }
            return Results.Json(spots, SerieJson.Default.ListAfleveringSpot);
        });
    }
}
