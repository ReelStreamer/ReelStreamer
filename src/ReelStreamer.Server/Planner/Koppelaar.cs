using ReelStreamer.Core.Metadata;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

/// <summary>Zoekt één game- of muziekspot op; voor de achtergrondtaak en voor de spot die je opent.</summary>
public sealed class Koppelaar(SteamWinkel steam, GogWinkel gog, MusicBrainz muziek)
{
    public async Task KoppelAsync(SpotIndex index, string spotId, string titel, int categorie, CancellationToken ct)
    {
        if (categorie == 2)
        {
            var naam = SteamWinkel.SpelNaam(titel);
            var opSteam = await steam.ZoekAsync(naam, ct);
            var opGog = opSteam is null ? await gog.ZoekAsync(naam, ct) : null;
            await index.ZetFilmAsync(new SpotFilm(spotId, opSteam is null && opGog is null ? null : "spel", SteamId: opSteam, GogId: opGog), ct);
        }
        else if (categorie == 1)
        {
            var nummer = MusicBrainz.Lees(titel) is { } album ? await muziek.ZoekAsync(album.Artiest, album.Album, ct) : null;
            await index.ZetFilmAsync(new SpotFilm(spotId, nummer is null ? null : "muziek", MbId: nummer), ct);
        }
    }

    /// <summary>
    /// De geopende spot meteen opzoeken als dat nog niet is gebeurd. Lukt het niet op tijd,
    /// dan toont de pagina de versies die al bekend zijn en pakt de achtergrondtaak hem later.
    /// </summary>
    public async Task BijOpenenAsync(SpotIndex index, string spotId, CancellationToken ct)
    {
        if (index.TitelVan(spotId) is not { Categorie: 1 or 2 } spot || index.IsOpgezocht(spotId)) return;
        using var kort = CancellationTokenSource.CreateLinkedTokenSource(ct);
        kort.CancelAfter(TimeSpan.FromSeconds(8));
        try { await KoppelAsync(index, spotId, spot.Titel, spot.Categorie, kort.Token); }
        catch (Exception e) when (e is HttpRequestException or SteamApiFout or System.Text.Json.JsonException
            || (e is OperationCanceledException && !ct.IsCancellationRequested)) { }
    }
}
