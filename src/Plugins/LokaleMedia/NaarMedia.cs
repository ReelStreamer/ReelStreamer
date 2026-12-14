using System.Collections.Concurrent;
using System.Text.Json;
using ReelStreamer.PluginSdk;

namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>De knop "Naar mijn media" op een spot: downloaden en daarna vanzelf in de goede map zetten.</summary>
public sealed class NaarMedia(Kern kern, Verplaatsing verplaatsing, MapWacht wacht)
{
    private readonly ConcurrentDictionary<string, string> bezig = new();
    private volatile string laatste = "";

    /// <summary>Wat de pagina laat zien: eerst de lopende verplaatsing, dan de downloads waarop gewacht wordt.</summary>
    public Voortgang Stand
    {
        get
        {
            var stand = verplaatsing.Stand;
            if (stand.Bezig) return stand;
            if (!bezig.IsEmpty) return new(true, 0, string.Join(" · ", bezig.Values));
            return laatste.Length > 0 ? new(false, 0, laatste) : stand;
        }
    }

    public async Task<PluginActieResult> StartAsync(ActieVerzoek verzoek, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(verzoek.MessageId)) return new("De spot ontbreekt.", 400);
        try
        {
            var pad = "spots/" + Uri.EscapeDataString(verzoek.MessageId);
            var spot = await kern.GetAsync(pad, ct);
            var titel = spot.GetProperty("titel").GetString()!;
            var soort = SpotSoort.Van(spot.GetProperty("categorie").GetInt32(),
                [.. spot.GetProperty("subCats").EnumerateArray().Select(s => s.GetString()!)]);
            // Eerst de map controleren: anders is er straks voor niets gedownload.
            if (Mappen.Zoek(await kern.InstellingenAsync(ct), soort).Fout is { } fout) return new(fout, 409);
            var id = (await kern.PostAsync(pad + "/nzb", ct: ct)).GetProperty("id").GetString()!;
            if (!bezig.TryAdd(id, $"{titel}: downloaden…")) return new("Deze download loopt al.", 409);
            try
            {
                await kern.PostAsync($"download/{id}?alles=true", ct: ct);
                await kern.PostAsync($"downloads/{id}/bezet", ct: ct);
            }
            catch { bezig.TryRemove(id, out _); throw; }
            _ = Task.Run(() => WachtAsync(id, titel, soort), CancellationToken.None);
            return new($"Download gestart. Daarna gaat hij vanzelf naar {soort.ToLowerInvariant()}.");
        }
        catch (Exception e) when (e is HttpRequestException or InvalidOperationException or KeyNotFoundException or TaskCanceledException)
        {
            return new("De spot kon niet worden gedownload.", 502);
        }
    }

    private async Task WachtAsync(string id, string titel, string soort)
    {
        try { laatste = await VerplaatsNaDownloadAsync(id, titel, soort); }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or HttpRequestException or InvalidOperationException or KeyNotFoundException or TaskCanceledException)
        {
            laatste = $"{titel}: niet verplaatst. {e.Message}";
        }
        finally { bezig.TryRemove(id, out _); }
    }

    /// <summary>Geeft de slotmelding; bij een lege tekst is de verplaatsing gestart en meldt die zichzelf.</summary>
    private async Task<string> VerplaatsNaDownloadAsync(string id, string titel, string soort)
    {
        while (true)
        {
            await Task.Delay(TimeSpan.FromSeconds(3));
            var status = await kern.GetAsync("download/" + id);
            var fase = status.GetProperty("fase").GetString();
            if (fase == "klaar") break;
            if (fase == "fout") return $"{titel}: download mislukt. {Melding(status)}";
            bezig[id] = $"{titel}: {fase} {status.GetProperty("procent").GetInt32()}%";
        }
        var (hoofdmap, eigen, fout) = Mappen.Zoek(await kern.InstellingenAsync(), soort);
        if (fout is not null) return $"{titel}: {fout} De download staat klaar op de pagina.";
        if (wacht.Slaapt(hoofdmap) is { } slaapt) return $"{titel}: {slaapt} De download staat klaar op de pagina.";
        var download = (await Downloads.LeesAsync(kern, default)).FirstOrDefault(d => d.Id == id);
        if (download is null) return $"{titel}: geen bestanden gevonden in de download.";
        var doelmap = Verplaatser.Doelmap(hoofdmap, SpotSoort.Submap(soort, titel, [.. download.Bestanden.Select(b => b.Naam)]));
        if (doelmap is null) return $"{titel}: deze mapnaam mag niet. De download staat klaar op de pagina.";
        var stappen = Plan.Maak(download with { Titel = titel }, doelmap, eigen);
        if (stappen.Count == 0) return $"{titel}: geen bestanden die bij deze soort horen.";
        if (Verplaatser.Controleer(stappen) is { } dubbel) return $"{titel}: {dubbel}";
        bezig[id] = $"{titel}: wacht op verplaatsen…";
        while (!verplaatsing.Start(download with { Titel = titel }, stappen, doelmap)) await Task.Delay(TimeSpan.FromSeconds(3));
        return "";
    }

    private static string? Melding(JsonElement status)
        => status.TryGetProperty("melding", out var m) && m.ValueKind == JsonValueKind.String ? m.GetString() : null;
}
