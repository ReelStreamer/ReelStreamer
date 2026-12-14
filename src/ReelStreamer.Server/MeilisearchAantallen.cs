using System.Text.Json.Serialization;

namespace ReelStreamer.Server;

/// <summary>Hoeveel spots er zijn en hoeveel daarvan in de zoekindex staan; null = niet op te vragen.</summary>
public sealed record MeilisearchAantalStatus(int Spots, long? Geindexeerd, long? InOpbouw);

[JsonSourceGenerationOptions(System.Text.Json.JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(MeilisearchAantalStatus))]
internal sealed partial class MeilisearchAantalJson : JsonSerializerContext;

public sealed partial class MeilisearchZoeker
{
    public async Task<MeilisearchAantalStatus> AantallenAsync(CancellationToken ct)
    {
        var spots = index.AantalSpots();
        if (Configuratie() is not { } config) return new(spots, null, null);
        try
        {
            var actief = await LeesAantalAsync(config, ct).ConfigureAwait(false);
            // Tijdens een herindexering vult zich een tweede index; die wordt aan het eind omgewisseld.
            long? opbouw = herindexeerSlot.CurrentCount == 0
                ? await LeesAantalAsync(config with { IndexNaam = config.IndexNaam + "_rebuild" }, ct).ConfigureAwait(false) : null;
            return new(spots, actief, opbouw);
        }
        catch (Exception e) when (e is HttpRequestException or System.Text.Json.JsonException || e is OperationCanceledException && !ct.IsCancellationRequested)
        {
            return new(spots, null, null);
        }
    }
}

public static class MeilisearchAantalRoutes
{
    public static void MapMeilisearchAantallen(this WebApplication app)
        => app.MapGet("/api/instellingen/meilisearch/aantallen", async (MeilisearchZoeker meilisearch, CancellationToken ct) =>
            Results.Json(await meilisearch.AantallenAsync(ct), MeilisearchAantalJson.Default.MeilisearchAantalStatus));
}
