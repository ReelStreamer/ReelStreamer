using System.Globalization;
using System.Net;
using System.Text.Json;

namespace ReelStreamer.Core.Metadata;

public sealed partial class Tmdb
{
    /// <summary>TMDB-nummers van een seizoen en eventueel een aflevering; per seizoen één keer opgehaald, 30 dagen bewaard.</summary>
    public async Task<(long? Seizoen, long? Aflevering)> SeizoenAsync(long serieId, int seizoen, int? aflevering, CancellationToken ct = default)
    {
        var k = string.Create(CultureInfo.InvariantCulture, $"seizoen2|{serieId}|{seizoen}");
        if (Ruw(k) is not { } lijst)
        {
            lijst = "";                                                    // "seizoennummer;1:123,2:456"
            try
            {
                using var d = await HaalAsync(string.Create(CultureInfo.InvariantCulture, $"tv/{serieId}/season/{seizoen}"), [], ct);
                var eigen = d.RootElement.TryGetProperty("id", out var id) ? id.GetInt64().ToString(CultureInfo.InvariantCulture) : "";
                var delen = d.RootElement.TryGetProperty("episodes", out var alle)
                    ? alle.EnumerateArray().Select(e => string.Create(CultureInfo.InvariantCulture,
                        $"{e.GetProperty("episode_number").GetInt32()}:{e.GetProperty("id").GetInt64()}"))
                    : [];
                lijst = eigen + ";" + string.Join(',', delen);
            }
            catch (TmdbFout e) when (e.Status == HttpStatusCode.NotFound) { }  // seizoen onbekend bij TMDB
            ZetRuw(k, lijst);
        }
        var helft = lijst.Split(';');
        if (helft.Length != 2) return (null, null);
        var voorvoegsel = aflevering?.ToString(CultureInfo.InvariantCulture) + ":";
        var deel = aflevering is null ? null : helft[1].Split(',').FirstOrDefault(x => x.StartsWith(voorvoegsel, StringComparison.Ordinal));
        return (Getal(helft[0]), deel is null ? null : Getal(deel[voorvoegsel.Length..]));

        static long? Getal(string tekst) => long.TryParse(tekst, CultureInfo.InvariantCulture, out var n) ? n : null;
    }

    /// <summary>IMDb-nummer van een aflevering; null als TMDB het niet kent.</summary>
    public async Task<string?> AfleveringImdbAsync(long serieId, int seizoen, int aflevering, CancellationToken ct = default)
    {
        var k = string.Create(CultureInfo.InvariantCulture, $"afleveringimdb|{serieId}|{seizoen}|{aflevering}");
        if (Ruw(k) is { } bewaard) return bewaard.Length == 0 ? null : bewaard;
        var imdb = "";
        try
        {
            using var d = await HaalAsync(string.Create(CultureInfo.InvariantCulture,
                $"tv/{serieId}/season/{seizoen}/episode/{aflevering}/external_ids"), [], ct);
            if (d.RootElement.TryGetProperty("imdb_id", out var i) && i.ValueKind == JsonValueKind.String) imdb = i.GetString() ?? "";
        }
        catch (TmdbFout e) when (e.Status == HttpStatusCode.NotFound) { }
        ZetRuw(k, imdb);
        return imdb.Length == 0 ? null : imdb;
    }
}
