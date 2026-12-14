using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using ReelStreamer.Core.Streamen;
using ReelStreamer.PluginSdk;

namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Een lokaal bestand zoals het tussen de spots staat.</summary>
public sealed record OverzichtItem(string Soort, string Pad, long Grootte, DateTimeOffset Gewijzigd);

/// <summary>Routes voor "Meenemen in het overzicht": de lijst, het bestand zelf en de omgezette video.</summary>
public static class LokaalOverzicht
{
    public static void MapOverzicht(this WebApplication app, Kern kern, MediaIndex index)
    {
        async Task<List<Regel>?> MappenAsync(CancellationToken ct)
        {
            var instellingen = await kern.InstellingenAsync(ct);
            return Aan(instellingen) ? Mappen.Alle(instellingen) : null;
        }

        app.MapGet("/overzicht", async (CancellationToken ct) =>
        {
            var mappen = await MappenAsync(ct);
            var inhoud = mappen is null ? [] : await index.LeesAsync(mappen, false, ct);
            var items = inhoud.SelectMany(m => m.Bestanden.Where(b => Voorstel.IsMedia(b.Pad) ? !Ondertitel(b.Pad) : true)
                .Select(b => new OverzichtItem(m.Soort, b.Pad, b.Grootte, b.Gewijzigd))).ToList();
            return Results.Json(items, PluginJson.Default.ListOverzichtItem);
        });
        app.MapGet("/bestand", async (string soort, string pad, HttpContext ctx, CancellationToken ct) =>
        {
            if (Vind(await MappenAsync(ct), soort, pad) is not { } bestand) return Results.NotFound();
            ctx.Response.Headers.XContentTypeOptions = "nosniff";
            var type = Type(bestand);
            // Wat de browser niet hoort uit te voeren gaat altijd als download.
            return Results.File(bestand, type, type == "application/octet-stream" ? Path.GetFileName(bestand) : null, enableRangeProcessing: true);
        });
        var omzetter = new Lazy<Omzetter?>(Omzetter.Zoek);
        app.MapGet("/omzetten", async (string soort, string pad, CancellationToken ct) =>
        {
            if (Vind(await MappenAsync(ct), soort, pad) is not { } bestand || omzetter.Value is not { } o) return Results.NotFound();
            return Results.Stream(uit => o.ZetOmAsync(bestand, null, 0, new Dictionary<string, string>(), uit, null, ct), "video/mp4");
        });
    }

    private static bool Aan(Dictionary<string, JsonElement> instellingen)
        => instellingen.TryGetValue("overzicht", out var v) && (v.ValueKind == JsonValueKind.True || v.ValueKind == JsonValueKind.String && v.GetString() == "true");

    private static bool Ondertitel(string pad) => Path.GetExtension(pad).ToLowerInvariant() is ".srt" or ".ass" or ".ssa" or ".sub" or ".idx" or ".vtt";

    /// <summary>Het volledige pad, alleen als het echt binnen de map van die soort ligt.</summary>
    public static string? Vind(IReadOnlyList<Regel>? mappen, string soort, string pad)
    {
        if (mappen?.FirstOrDefault(m => m.Naam == soort) is not { } map || !Voorstel.IsInhoud(pad)) return null;
        try
        {
            var wortel = Path.TrimEndingDirectorySeparator(Path.GetFullPath(map.Map));
            var vol = Path.GetFullPath(Path.Combine(wortel, pad));
            return vol.StartsWith(wortel + Path.DirectorySeparatorChar, StringComparison.Ordinal) && File.Exists(vol) ? vol : null;
        }
        catch (Exception e) when (e is ArgumentException or IOException or UnauthorizedAccessException) { return null; }
    }

    private static string Type(string pad) => Path.GetExtension(pad).ToLowerInvariant() switch
    {
        ".mp4" or ".m4v" => "video/mp4",
        ".mkv" => "video/x-matroska",
        ".webm" => "video/webm",
        ".avi" => "video/x-msvideo",
        ".mp3" => "audio/mpeg",
        ".m4a" => "audio/mp4",
        ".flac" => "audio/flac",
        ".ogg" or ".opus" => "audio/ogg",
        ".pdf" => "application/pdf",
        _ => "application/octet-stream",
    };
}
