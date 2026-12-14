using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using ReelStreamer.Core.Streamen;
using ReelStreamer.PluginSdk;

namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Een lokaal bestand zoals het tussen de spots staat.</summary>
public sealed record OverzichtItem(string Soort, string Pad, long Grootte, DateTimeOffset Gewijzigd);

/// <summary>Routes voor de mappen die gestreamd mogen worden: de lijst, het bestand zelf en de omgezette video.</summary>
public static class LokaalOverzicht
{
    public static void MapOverzicht(this WebApplication app, Kern kern, MediaIndex index)
    {
        async Task<List<Regel>> MappenAsync(CancellationToken ct) => Mappen.Streambaar(await kern.InstellingenAsync(ct));

        app.MapGet("/overzicht", async (CancellationToken ct) =>
        {
            var mappen = await MappenAsync(ct);
            var inhoud = await index.LeesAsync(mappen, false, ct);
            var items = inhoud.SelectMany(m => m.Bestanden.Where(b => InOverzicht(m.Soort, b.Pad))
                .Select(b => new OverzichtItem(m.Soort, b.Pad, b.Grootte, b.Gewijzigd))).ToList();
            return Results.Json(items, PluginJson.Default.ListOverzichtItem);
        });
        app.MapGet("/poster", async (string soort, string pad, HttpContext ctx, CancellationToken ct) =>
        {
            var mappen = await MappenAsync(ct);
            if (VindPoster(mappen, soort, pad) is not { } poster) return Results.NotFound();
            ctx.Response.Headers.XContentTypeOptions = "nosniff";
            ctx.Response.Headers.CacheControl = "private, max-age=300";
            var ext = Path.GetExtension(poster);
            var type = ext is ".jpg" or ".jpeg" ? "image/jpeg" : $"image/{ext[1..]}";
            return Results.File(poster, type);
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

    private static bool HeeftPoster(string soort) => soort is "Films" or "Series";

    private static bool InOverzicht(string soort, string pad)
        => !Ondertitel(pad) && (!(HeeftPoster(soort) || soort == "Muziek") || Voorstel.IsMedia(pad) || Path.GetExtension(pad).Equals(".webm", StringComparison.OrdinalIgnoreCase));

    public static string? VindPoster(IReadOnlyList<Regel> mappen, string soort, string pad)
    {
        if (!HeeftPoster(soort) || !InOverzicht(soort, pad) || Vind(mappen, soort, pad) is null)
            return null;
        var map = Path.GetDirectoryName(pad) ?? "";
        foreach (var naam in PosterNamen(Path.GetFileNameWithoutExtension(pad)))
        {
            foreach (var ext in new[] { ".jpg", ".jpeg", ".png", ".webp" })
            {
                if (Vind(mappen, soort, Path.Combine(map, naam + ext)) is { } poster) return poster;
            }
        }
        return null;
    }

    private static IEnumerable<string> PosterNamen(string naam)
    {
        yield return naam + "-poster";
        yield return "poster";
        var seizoen = System.Text.RegularExpressions.Regex.Match(naam, @"(?:^|[. _-])S([0-9]{2,3})E[0-9]", System.Text.RegularExpressions.RegexOptions.IgnoreCase);
        if (seizoen.Success) yield return $"season{seizoen.Groups[1].Value}-poster";
        yield return "folder";
        yield return naam + "-thumb";
        yield return naam;
    }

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
