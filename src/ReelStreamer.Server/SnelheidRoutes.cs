using System.Text.Json.Serialization;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;

namespace ReelStreamer.Server;

[JsonSourceGenerationOptions(System.Text.Json.JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(SnelheidInstellingen))]
[JsonSerializable(typeof(Melding))]
internal sealed partial class SnelheidJson : JsonSerializerContext;

/// <summary>Maximale up- en downloadsnelheid (serverinstelling, alleen beheerders).</summary>
public static class SnelheidRoutes
{
    public static bool Geldig(double mbs) => mbs == 0 || mbs is >= 0.1 and <= 1000;

    public static void MapSnelheid(this WebApplication app)
    {
        var opgeslagen = app.Services.GetRequiredService<InstellingenOpslag>().LeesInstellingen().SnelheidOfStandaard;
        app.Services.GetRequiredService<Snelheidslimiet>().Stel(opgeslagen.MaxDownload, opgeslagen.MaxUpload);

        app.MapGet("/api/instellingen/snelheid", (InstellingenOpslag opslag) =>
            Results.Json(opslag.LeesInstellingen().SnelheidOfStandaard, SnelheidJson.Default.SnelheidInstellingen));
        app.MapPut("/api/instellingen/snelheid", async (HttpRequest req, InstellingenOpslag opslag, Snelheidslimiet limiet) =>
        {
            var w = await req.ReadFromJsonAsync(SnelheidJson.Default.SnelheidInstellingen);
            if (w is null || !Geldig(w.MaxDownload) || !Geldig(w.MaxUpload))
                return Results.Json(new Melding("Vul 0 (onbeperkt) of een waarde van 0,1 tot 1000 MB/s in."), SnelheidJson.Default.Melding, statusCode: 400);
            opslag.Bewaar(opslag.LeesInstellingen() with { Snelheid = w }, opslag.LeesGeheimen());
            limiet.Stel(w.MaxDownload, w.MaxUpload);
            return Results.Json(w, SnelheidJson.Default.SnelheidInstellingen);
        });
    }
}
