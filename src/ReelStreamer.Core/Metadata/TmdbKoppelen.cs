using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Core.Metadata;

public static class TmdbKoppelen
{
    /// <summary>Zoekt de film of aflevering bij een spot op en onthoudt de relaties in de spotdatabase.</summary>
    public static async Task<FilmInfo?> KoppelAsync(this SpotIndex index, Tmdb tmdb, string spotId, string titel, CancellationToken ct = default)
    {
        var imdb = index.ImdbVan(spotId);
        var info = await tmdb.ZoekAsync(titel, imdb, ct);
        var zeker = imdb is not null && info?.ImdbId == imdb;
        var naam = ReleaseNaam.Lees(titel);
        var film = info switch
        {
            null => new SpotFilm(spotId, null),
            { Soort: "serie" } => await SerieAsync(tmdb, spotId, info, naam, zeker, ct),
            _ => new SpotFilm(spotId, "film", info.TmdbId, info.ImdbId, Zeker: zeker),
        };
        await index.ZetFilmAsync(film, ct);
        return info;
    }

    private static async Task<SpotFilm> SerieAsync(Tmdb tmdb, string spotId, FilmInfo serie, ReleaseInfo naam, bool zeker, CancellationToken ct)
    {
        var rij = new SpotFilm(spotId, "serie", SerieTmdbId: serie.TmdbId, Seizoen: naam.Seizoen, Aflevering: naam.Aflevering, Zeker: zeker);
        if (naam.Seizoen is not { } s) return rij with { TmdbId = serie.TmdbId, ImdbId = serie.ImdbId };

        var (seizoenId, afleveringId) = await tmdb.SeizoenAsync(serie.TmdbId, s, naam.Aflevering, ct);
        if (naam.Aflevering is not { } a)
            return rij with { TmdbId = seizoenId, ParentTmdbId = serie.TmdbId, ParentImdbId = serie.ImdbId };
        var imdb = afleveringId is null ? null : await tmdb.AfleveringImdbAsync(serie.TmdbId, s, a, ct);
        return rij with { TmdbId = afleveringId, ImdbId = imdb, ParentTmdbId = seizoenId, ParentImdbId = serie.ImdbId };
    }
}
