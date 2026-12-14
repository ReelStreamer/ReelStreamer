using System.Text.Json;
using System.Text.Json.Serialization;

namespace ReelStreamer.Core.Metadata;

/// <summary>Acteur of regisseur, met de titels waar die persoon het bekendst van is.</summary>
public sealed record PersoonDetail(string Naam, string? Foto, string? Biografie, string? Geboren, string? Overleden, string? Geboorteplaats, Verwant[] BekendVan);

[JsonSerializable(typeof(PersoonDetail))]
internal sealed partial class PersoonJson : JsonSerializerContext;

public sealed partial class Tmdb
{
    /// <summary>Gegevens van een persoon; 30 dagen bewaard. Gooit <see cref="TmdbFout"/> of HttpRequestException.</summary>
    public async Task<PersoonDetail> PersoonAsync(long id, CancellationToken ct = default)
    {
        var t = taal();
        var k = $"persoon|{id}|{t}";
        if (Ruw(k) is { } bewaard && JsonSerializer.Deserialize(bewaard, PersoonJson.Default.PersoonDetail) is { } uit) return uit;

        using var d = await HaalAsync($"person/{id}", [("language", t), ("append_to_response", "combined_credits")], ct);
        var persoon = LeesPersoon(d.RootElement);
        // Veel biografieën bestaan alleen in het Engels.
        if (persoon.Biografie is null && !t.StartsWith("en", StringComparison.OrdinalIgnoreCase))
        {
            using var en = await HaalAsync($"person/{id}", [("language", "en-US")], ct);
            persoon = persoon with { Biografie = Tekst(en.RootElement, "biography") };
        }
        ZetRuw(k, JsonSerializer.Serialize(persoon, PersoonJson.Default.PersoonDetail));
        return persoon;
    }

    private static string? Tekst(JsonElement x, string naam)
        => x.TryGetProperty(naam, out var v) && v.ValueKind == JsonValueKind.String && v.GetString() is { Length: > 0 } s ? s : null;

    private static PersoonDetail LeesPersoon(JsonElement e)
    {
        var credits = e.TryGetProperty("combined_credits", out var cc) ? cc : default;
        IEnumerable<JsonElement> Lijst(string naam) =>
            credits.ValueKind == JsonValueKind.Object && credits.TryGetProperty(naam, out var l) && l.ValueKind == JsonValueKind.Array ? l.EnumerateArray() : [];
        static long Stemmen(JsonElement x) => x.TryGetProperty("vote_count", out var n) && n.TryGetInt64(out var aantal) ? aantal : 0;
        // Talkshows en nieuws (waar iemand als zichzelf zit) tellen niet als "bekend van".
        static bool Praatprogramma(JsonElement x) =>
            x.TryGetProperty("genre_ids", out var g) && g.ValueKind == JsonValueKind.Array && g.EnumerateArray().Any(i => i.GetInt32() is 10767 or 10763);

        var werk = Tekst(e, "known_for_department") is "Directing"
            ? Lijst("crew").Where(x => Tekst(x, "job") == "Director")
            : Lijst("cast").Where(x => !Praatprogramma(x));
        var bekend = werk.Where(x => x.TryGetProperty("id", out _))
            .OrderByDescending(Stemmen)
            .DistinctBy(x => x.GetProperty("id").GetInt64())
            .Select(x => new Verwant(x.GetProperty("id").GetInt64(), Tekst(x, "title") ?? Tekst(x, "name") ?? "", Tekst(x, "original_title") ?? Tekst(x, "original_name"),
                (Tekst(x, "release_date") ?? Tekst(x, "first_air_date")) is { Length: >= 4 } datum && int.TryParse(datum.AsSpan(0, 4), out var j) ? j : null,
                Tekst(x, "poster_path") is { } p ? Beeld + "w342" + p : null,
                x.TryGetProperty("vote_average", out var va) && va.TryGetDouble(out var cijfer) && cijfer > 0 ? Math.Round(cijfer, 1) : null))
            .Where(v => v.Titel.Length > 0).Take(30);
        return new PersoonDetail(Tekst(e, "name") ?? "", Tekst(e, "profile_path") is { } f ? Beeld + "w342" + f : null, Tekst(e, "biography"),
            Tekst(e, "birthday"), Tekst(e, "deathday"), Tekst(e, "place_of_birth"), [.. bekend]);
    }
}
