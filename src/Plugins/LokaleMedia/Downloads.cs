using System.Text.Json;
using ReelStreamer.PluginSdk;

namespace ReelStreamer.Plugins.LokaleMedia;

public sealed record Bestand(string Naam, string Pad, long Grootte);
public sealed record Download(string Id, string Titel, string? Spot, List<Bestand> Bestanden);

/// <summary>Leest de afgeronde downloads uit de kern.</summary>
public static class Downloads
{
    public static async Task<List<Download>> LeesAsync(Kern kern, CancellationToken ct)
    {
        var json = await kern.GetAsync("downloads", ct);
        if (json.ValueKind != JsonValueKind.Array) return [];
        return [.. json.EnumerateArray().Select(d => new Download(
            d.GetProperty("id").GetString()!, d.GetProperty("titel").GetString()!,
            d.TryGetProperty("spot", out var s) ? s.GetString() : null,
            [.. d.GetProperty("bestanden").EnumerateArray()
                .Select(b => new Bestand(b.GetProperty("naam").GetString()!, b.GetProperty("pad").GetString()!, b.GetProperty("grootte").GetInt64()))
                .Where(b => Voorstel.IsInhoud(b.Naam))]))
            .Where(d => d.Bestanden.Count > 0)];
    }
}
