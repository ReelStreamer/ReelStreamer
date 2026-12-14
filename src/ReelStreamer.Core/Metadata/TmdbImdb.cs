namespace ReelStreamer.Core.Metadata;

public sealed partial class Tmdb
{
    /// <summary>Info via het IMDb-nummer uit de spot; zonder nummer, of als TMDB het niet kent, op titel en jaar.</summary>
    public async Task<FilmInfo?> ZoekAsync(string titel, string? imdbId, CancellationToken ct = default)
    {
        if (imdbId is null) return await ZoekAsync(titel, ct);
        var t = taal();
        var k = $"imdb|{imdbId}|{t}";
        if (UitCache(k) is not { } bewaard)
        {
            var info = await ZoekImdbAsync(imdbId, t, ct);
            Bewaar(k, info);
            return info ?? await ZoekAsync(titel, ct);
        }
        return bewaard.Info ?? await ZoekAsync(titel, ct);
    }

    private async Task<FilmInfo?> ZoekImdbAsync(string imdbId, string t, CancellationToken ct)
    {
        string soort;
        long id;
        using (var zoek = await HaalAsync("find/" + imdbId, [("external_source", "imdb_id"), ("language", t)], ct))
        {
            if (Eerste(zoek, "movie_results") is { } film) (soort, id) = ("movie", film);
            else if (Eerste(zoek, "tv_results") is { } serie) (soort, id) = ("tv", serie);
            else return null;
        }
        using var d = await HaalAsync($"{soort}/{id}", [("language", t), ("append_to_response", "external_ids,videos"), ("include_video_language", t.Split('-')[0] + ",en,null")], ct);
        return Lees(d.RootElement, soort == "tv" ? "serie" : "film");
    }

    private static long? Eerste(System.Text.Json.JsonDocument d, string lijst) =>
        d.RootElement.TryGetProperty(lijst, out var res) && res.GetArrayLength() > 0 ? res[0].GetProperty("id").GetInt64() : null;
}
