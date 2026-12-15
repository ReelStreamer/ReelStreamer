using System.Text.Json;
using System.Text.RegularExpressions;

namespace ReelStreamer.Core.Metadata;

/// <summary>Zoekt een album bij MusicBrainz. Gratis, maar hooguit één aanvraag per seconde.</summary>
public sealed partial class MusicBrainz(HttpClient http)
{
    private static readonly TimeSpan Tussen = TimeSpan.FromSeconds(1.1);
    private readonly SemaphoreSlim beurt = new(1, 1);
    private DateTime vorige;

    private async Task WachtOpBeurtAsync(CancellationToken ct)
    {
        await beurt.WaitAsync(ct).ConfigureAwait(false);
        try
        {
            var rest = vorige + Tussen - DateTime.UtcNow;
            if (rest > TimeSpan.Zero) await Task.Delay(rest, ct).ConfigureAwait(false);
            vorige = DateTime.UtcNow;
        }
        finally { beurt.Release(); }
    }

    [GeneratedRegex(@"[\[(].*$|\b(?:flac|mp3|wav|web|vinyl|320|24.?bit|16.?bit|(?:19|20)\d\d)\b.*$", RegexOptions.IgnoreCase)]
    private static partial Regex Staart();

    /// <summary>"Artiest - Album (2024) FLAC" wordt (Artiest, Album); null zonder die vorm.</summary>
    public static (string Artiest, string Album)? Lees(string titel)
    {
        var delen = titel.Replace('_', ' ').Split(titel.Contains(" - ", StringComparison.Ordinal) ? " - " : "-", 2, StringSplitOptions.TrimEntries);
        if (delen.Length != 2) return null;
        var album = Staart().Replace(delen[1], "").Trim(' ', '-', '.');
        return delen[0].Length > 0 && album.Length > 0 ? (delen[0], album) : null;
    }

    public async Task<string?> ZoekAsync(string artiest, string album, CancellationToken ct = default)
    {
        static string Zin(string s) => "\"" + s.Replace("\\", " ").Replace("\"", " ") + "\"";
        var vraag = Uri.EscapeDataString($"artist:{Zin(artiest)} AND releasegroup:{Zin(album)}");
        using var verzoek = new HttpRequestMessage(HttpMethod.Get, "https://musicbrainz.org/ws/2/release-group/?fmt=json&limit=1&query=" + vraag);
        verzoek.Headers.UserAgent.ParseAdd("ReelStreamer/1.0 (+https://github.com/ReelStreamer/ReelStreamer)");   // MusicBrainz wil weten wie er vraagt
        await WachtOpBeurtAsync(ct).ConfigureAwait(false);
        using var r = await http.SendAsync(verzoek, ct).ConfigureAwait(false);
        r.EnsureSuccessStatusCode();
        using var d = JsonDocument.Parse(await r.Content.ReadAsStringAsync(ct).ConfigureAwait(false));
        if (!d.RootElement.TryGetProperty("release-groups", out var groepen) || groepen.GetArrayLength() == 0) return null;
        var eerste = groepen[0];
        return eerste.TryGetProperty("score", out var score) && score.GetInt32() >= 90 ? eerste.GetProperty("id").GetString() : null;
    }
}
