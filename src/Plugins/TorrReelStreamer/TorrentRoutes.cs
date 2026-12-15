using System.Diagnostics;
using MonoTorrent.Client;

static class TorrentRoutes
{
    public static async Task<IResult> ToevoegenAsync(VoegToeVraag vraag, TorrentEngine engine, TorrentBron bron, CancellationToken ct)
    {
        var fout = await ValideerAsync(vraag.Link, bron, ct);
        if (fout is not null) return fout;
        try { return Results.Ok(await engine.VoegToeAsync(vraag.Link, ct)); }
        catch (TimeoutException) { return Results.Json(new FoutAntwoord("Ophalen van het torrentbestand duurde te lang."), TorrentJson.Default.FoutAntwoord, statusCode: 502); }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Results.Json(new FoutAntwoord("Torrentmetadata kwam niet op tijd binnen."), TorrentJson.Default.FoutAntwoord, statusCode: 504); }
        catch (HttpRequestException) { return Results.Json(new FoutAntwoord("Het torrentbestand kon niet worden opgehaald."), TorrentJson.Default.FoutAntwoord, statusCode: 502); }
        catch (FormatException) { return Results.BadRequest(new FoutAntwoord("De magnetlink is ongeldig.")); }
        catch (InvalidDataException) { return Results.BadRequest(new FoutAntwoord("De URL bevat geen geldig torrentbestand.")); }
    }

    public static async Task<IResult> ControleerAsync(VoegToeVraag vraag, TorrentEngine engine, TorrentBron bron, CancellationToken ct)
    {
        var fout = await ValideerAsync(vraag.Link, bron, ct);
        if (fout is not null) return fout;
        try { return Results.Ok(await engine.ControleerAsync(vraag.Link, ct)); }
        catch (Exception e) when (e is TimeoutException or OperationCanceledException or HttpRequestException or FormatException or InvalidDataException or IOException)
        {
            return Results.Ok(new TorrentProef(false, null, 0, 0, 0, 0, "Geen metadata of streamdata ontvangen binnen de testtijd."));
        }
    }

    private static async Task<IResult?> ValideerAsync(string? link, TorrentBron bron, CancellationToken ct)
    {
        if (link is not { Length: > 0 and <= 4096 } ||
            (!link.StartsWith("magnet:", StringComparison.OrdinalIgnoreCase) &&
             (!Uri.TryCreate(link, UriKind.Absolute, out var uri) || uri.Scheme is not ("http" or "https") || uri.UserInfo.Length > 0)))
            return Results.BadRequest(new FoutAntwoord("Gebruik een geldige magnetlink of http(s)-link naar een torrentbestand."));
        if (Uri.TryCreate(link, UriKind.Absolute, out var download) && download.Scheme is "http" or "https" && !await bron.IsToegestaanAsync(download, ct))
            return Results.Json(new FoutAntwoord("Stel het basisadres van de torrentbron in bij TorrReelStreamer in Pluginbeheer."), TorrentJson.Default.FoutAntwoord, statusCode: 403);
        return null;
    }
}
