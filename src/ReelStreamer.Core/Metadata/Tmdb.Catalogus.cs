using System.Text.Json;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Core.Metadata;

public sealed partial class Tmdb
{
    // Eén SQLite-query per blok. Een lege cache veroorzaakt nooit honderden externe aanvragen.
    public Dictionary<string, FilmInfo> VoorCatalogus(IEnumerable<(string Id, string Titel)> rijen,
        IReadOnlyDictionary<string, string> imdb, CancellationToken ct)
    {
        var t = taal();
        var aanvragen = rijen.Select(r => (r.Id, Titel: Sleutel(ReleaseNaam.Lees(r.Titel), t),
            Imdb: imdb.TryGetValue(r.Id, out var nummer) ? $"imdb|{nummer}|{t}" : "")).ToArray();
        var sleutels = aanvragen.SelectMany(a => new[] { a.Titel, a.Imdb }).Where(k => k != "").Distinct();
        var cache = new Dictionary<string, FilmInfo>();
        using var c = Open();
        using var cmd = c.CreateCommand();
        var parameters = sleutels.Select((k, i) => cmd.Parameters.AddWithValue("$k" + i, k).ParameterName).ToArray();
        if (parameters.Length == 0) return cache;
        cmd.CommandText = $"SELECT sleutel,json FROM tmdb WHERE json IS NOT NULL AND opgehaald > $grens AND sleutel IN ({string.Join(",", parameters)})";
        cmd.Parameters.AddWithValue("$grens", (DateTimeOffset.UtcNow - Gevonden).ToUnixTimeSeconds());
        using var reader = cmd.ExecuteReader();
        while (reader.Read())
        {
            ct.ThrowIfCancellationRequested();
            using var json = JsonDocument.Parse(reader.GetString(1));
            var root = json.RootElement;
            cache[reader.GetString(0)] = Lees(root, root.GetProperty("soort").GetString()!);
        }
        var uit = new Dictionary<string, FilmInfo>();
        foreach (var a in aanvragen)
            if (cache.TryGetValue(a.Imdb, out var info) || cache.TryGetValue(a.Titel, out info)) uit[a.Id] = info;
        return uit;
    }
}
