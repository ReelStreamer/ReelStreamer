namespace ReelStreamer.Core.Spotnet;

/// <summary>
/// Welke film, aflevering, spel (SteamId of GogId) of album (MbId) een spot is. Soort "film", "serie", "spel" of "muziek"; null = gezocht maar niet gevonden.
/// Serie: aflevering → ouder is het seizoen; seizoenpakket → ouder is de serie. IMDb kent geen seizoensnummers,
/// dus ParentImdbId is altijd dat van de serie. SerieTmdbId staat op elke serierij.
/// </summary>
public sealed record SpotFilm(string SpotId, string? Soort, long? TmdbId = null, string? ImdbId = null,
    long? ParentTmdbId = null, string? ParentImdbId = null,
    long? SerieTmdbId = null, int? Seizoen = null, int? Aflevering = null, bool Zeker = false,
    long? SteamId = null, string? MbId = null, long? GogId = null);
