using System.Text.Json.Serialization;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;

namespace ReelStreamer.Server;

[JsonSourceGenerationOptions(System.Text.Json.JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(TranscodeInstellingen))]
[JsonSerializable(typeof(Melding))]
internal sealed partial class TranscodeJson : JsonSerializerContext;

/// <summary>Maximale videobitrate bij het omzetten voor de browser (5.16, serverinstelling, alleen beheerders).</summary>
public static class TranscodeRoutes
{
    public static bool Geldig(double mbs) => mbs == 0 || mbs is >= 0.1 and <= 1000;

    public static void MapTranscode(this WebApplication app)
    {
        app.MapGet("/api/instellingen/transcode", (InstellingenOpslag opslag) =>
            Results.Json(opslag.LeesInstellingen().TranscodeOfStandaard, TranscodeJson.Default.TranscodeInstellingen));
        app.MapPut("/api/instellingen/transcode", async (HttpRequest req, InstellingenOpslag opslag) =>
        {
            var w = await req.ReadFromJsonAsync(TranscodeJson.Default.TranscodeInstellingen);
            if (w is null || !Geldig(w.MaxBitrateMBps))
                return Results.Json(new Melding("Vul 0 (onbeperkt) of een waarde van 0,1 tot 1000 MB/s in."), TranscodeJson.Default.Melding, statusCode: 400);
            opslag.Bewaar(opslag.LeesInstellingen() with { Transcode = w }, opslag.LeesGeheimen());
            return Results.Json(w, TranscodeJson.Default.TranscodeInstellingen);
        });
    }
}
