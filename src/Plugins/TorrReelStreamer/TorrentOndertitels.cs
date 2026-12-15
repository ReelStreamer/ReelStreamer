using System.Text.Json;
using MonoTorrent;
using MonoTorrent.Client;
using ReelStreamer.Core.Streamen;

sealed record TorrentOndertitel(string Id, string? Taal, string Label, string Url);
sealed record TorrentOndertitelAanbod(bool Voltooid, IReadOnlyList<TorrentOndertitel> Sporen);
sealed record TorrentMovieHash(string Hash);

sealed partial class TorrentEngine
{
    internal static ITorrentManagerFile? Videobestand(TorrentManager? manager, int index)
        => manager is not null && index >= 0 && index < manager.Files.Count &&
            Type(manager.Files[index].Path).StartsWith("video/", StringComparison.Ordinal)
                ? manager.Files[index] : null;

    internal static IEnumerable<(ITorrentManagerFile Bestand, int Index)> LosseOndertitels(
        TorrentManager manager, ITorrentManagerFile video)
    {
        var titel = Path.GetFileNameWithoutExtension(video.Path);
        var eenVideo = manager.Files.Count(f => Type(f.Path).StartsWith("video/", StringComparison.Ordinal)) == 1;
        return manager.Files.Select((bestand, index) => (Bestand: bestand, Index: index)).Where(x =>
        {
            if (x.Bestand.Length > Ondertitels.MaxGrootte || !Ondertitels.IsOndertitel(x.Bestand.Path)) return false;
            var naam = Path.GetFileNameWithoutExtension(x.Bestand.Path);
            return eenVideo || naam.Equals(titel, StringComparison.OrdinalIgnoreCase) || naam.StartsWith(titel + ".", StringComparison.OrdinalIgnoreCase);
        });
    }

    internal string? VoltooidPad(ITorrentManagerFile bestand)
    {
        if (!bestand.BitField.AllTrue) return null;
        var pad = Path.GetFullPath(bestand.FullPath);
        var relatief = Path.GetRelativePath(downloadMap, pad);
        if (Path.IsPathRooted(relatief) || relatief == ".." || relatief.StartsWith(".." + Path.DirectorySeparatorChar, StringComparison.Ordinal))
            return null;
        var fysiek = new FileInfo(pad);
        return fysiek.Exists && fysiek.Length == bestand.Length ? pad : null;
    }
}

static class TorrentOndertitels
{
    private static readonly Lazy<string?> Probe = new(IngebouwdeOndertitels.ZoekProbe);
    private static readonly Lazy<string?> Ffmpeg = new(IngebouwdeOndertitels.ZoekFfmpeg);

    public static async Task<IResult> LijstAsync(string hash, int index, TorrentEngine engine, CancellationToken ct)
    {
        var manager = engine.Zoek(hash);
        if (TorrentEngine.Videobestand(manager, index) is not { } video) return Results.NotFound();
        var route = $"/api/plugin/torrreelstreamer/ondertitel/{Uri.EscapeDataString(hash)}/{index}";
        var bestanden = TorrentEngine.LosseOndertitels(manager!, video).ToArray();
        var sporen = new List<TorrentOndertitel>();
        var wachtOpBestand = false;
        foreach (var (bestand, nummer) in bestanden)
        {
            if (engine.VoltooidPad(bestand) is null)
            {
                wachtOpBestand = true;
                continue;
            }

            var info = Ondertitels.Maak(bestand.Path);
            sporen.Add(new($"los:{nummer}", info.Taal, info.Label, $"{route}/los/{nummer}"));
        }

        var voltooid = engine.VoltooidPad(video);
        if (voltooid is not null && Probe.Value is { } probe && Ffmpeg.Value is not null)
        {
            using var timeout = MetLimiet(ct, 10);
            try
            {
                foreach (var spoor in await IngebouwdeOndertitels.LijstAsync(voltooid, probe, timeout.Token, beperkInvoer: true))
                    sporen.Add(new($"ingebouwd:{spoor.Nr}", spoor.Taal, spoor.Label, $"{route}/ingebouwd/{spoor.Nr}"));
            }
            catch (Exception e) when (e is IOException or InvalidDataException or JsonException || e is OperationCanceledException && !ct.IsCancellationRequested)
            { /* De leesbare losse sporen blijven beschikbaar. */ }
        }

        return Results.Ok(new TorrentOndertitelAanbod(voltooid is not null && !wachtOpBestand,
            sporen.OrderBy(o => o.Taal == "nl" ? 0 : o.Taal == "en" ? 1 : 2).ToArray()));
    }

    public static async Task<IResult> SpoorAsync(string hash, int index, int nr, TorrentEngine engine, CancellationToken ct)
    {
        var video = TorrentEngine.Videobestand(engine.Zoek(hash), index);
        if (video is null || engine.VoltooidPad(video) is not { } pad || Ffmpeg.Value is not { } ffmpeg || Probe.Value is null)
            return Results.NotFound();

        using var timeout = MetLimiet(ct, 30);
        try
        {
            return await IngebouwdeOndertitels.AlsVttAsync(pad, nr, ffmpeg, timeout.Token, beperkInvoer: true) is { } vtt
                ? Results.Text(vtt, "text/vtt; charset=utf-8") : Results.NotFound();
        }
        catch (Exception e) when (e is IOException or InvalidDataException or JsonException || e is OperationCanceledException && !ct.IsCancellationRequested)
        {
            return Results.Json(new FoutAntwoord("Het ingebouwde ondertitelspoor kon niet worden gelezen."), TorrentJson.Default.FoutAntwoord, statusCode: 502);
        }
    }

    public static async Task<IResult> LosAsync(string hash, int index, int nr, TorrentEngine engine, CancellationToken ct)
    {
        var manager = engine.Zoek(hash);
        if (TorrentEngine.Videobestand(manager, index) is not { } video) return Results.NotFound();
        var (bestand, _) = TorrentEngine.LosseOndertitels(manager!, video).FirstOrDefault(t => t.Index == nr);
        if (bestand is null || engine.VoltooidPad(bestand) is not { } pad) return Results.NotFound();
        return await Ondertitels.AlsVttUitBestandAsync(pad, ct) is { } vtt
            ? Results.Text(vtt, "text/vtt; charset=utf-8") : Results.NotFound();
    }

    public static async Task<IResult> MovieHashAsync(string hash, int index, TorrentEngine engine, CancellationToken ct)
    {
        var video = TorrentEngine.Videobestand(engine.Zoek(hash), index);
        if (video is null || engine.VoltooidPad(video) is not { } pad) return Results.NotFound();
        await using var stroom = File.OpenRead(pad);
        return await MovieHash.BerekenAsync(stroom, ct) is { } sleutel ? Results.Ok(new TorrentMovieHash(sleutel)) : Results.NotFound();
    }

    private static CancellationTokenSource MetLimiet(CancellationToken ct, int seconden)
    {
        var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
        timeout.CancelAfter(TimeSpan.FromSeconds(seconden));
        return timeout;
    }
}
