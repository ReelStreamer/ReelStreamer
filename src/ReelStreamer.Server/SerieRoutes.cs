using System.Text.Json.Serialization;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

[JsonSourceGenerationOptions(System.Text.Json.JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(SerieLijst))]
[JsonSerializable(typeof(List<AfleveringSpot>))]
internal sealed partial class SerieJson : JsonSerializerContext;

public static class SerieRoutes
{
    public static void MapSeries(this WebApplication app)
    {
        app.MapGet("/api/spots/series", (string? q, int? pagina, SpotIndex index) =>
            Results.Json(index.Series(q, pagina ?? 1, 48), SerieJson.Default.SerieLijst));
        app.MapGet("/api/spots/series/afleveringen", (string sleutel, SpotIndex index) =>
            Results.Json(index.Afleveringen(sleutel), SerieJson.Default.ListAfleveringSpot));
    }
}
