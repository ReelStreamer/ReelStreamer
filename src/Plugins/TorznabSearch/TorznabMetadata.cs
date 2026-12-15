using System.Net;
using System.Text.Json;
using ReelStreamer.PluginSdk;

static class TorznabMetadata
{
    public static async Task<IResult> HaalAsync(Kern kern, TorznabOpslag opslag, string pad, CancellationToken ct)
    {
        JsonElement metadata;
        try
        {
            metadata = await kern.GetAsync(pad, ct);
            if (metadata.ValueKind == JsonValueKind.Object ||
                metadata.ValueKind == JsonValueKind.Array && metadata.GetArrayLength() > 0)
                opslag.BewaarMetadata(pad, metadata);
        }
        catch (HttpRequestException e) when (e.StatusCode is null or HttpStatusCode.BadGateway or HttpStatusCode.ServiceUnavailable or HttpStatusCode.GatewayTimeout)
        {
            metadata = opslag.LeesMetadata(pad);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            metadata = opslag.LeesMetadata(pad);
        }
        catch (HttpRequestException)
        {
            return Results.NoContent();
        }
        return metadata.ValueKind is JsonValueKind.Undefined or JsonValueKind.Null
            ? Results.NoContent()
            : Results.Json(metadata, TorznabJson.Default.JsonElement);
    }
}
