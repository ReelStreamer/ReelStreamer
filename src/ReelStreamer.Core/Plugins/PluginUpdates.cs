using System.Security.Cryptography;
using System.Text.Json;

namespace ReelStreamer.Core.Plugins;

/// <summary>Een geïnstalleerde plugin: de versie die bij deze server zit (null = niet meegeleverd) en of die nieuwer is.</summary>
public sealed record PluginUpdate(string Id, string? Meegeleverd, bool Nieuwer, bool Automatisch);

/// <summary>Een meegeleverde plugin die nog niet geïnstalleerd is.</summary>
public sealed record PluginAanbod(string Id, string Naam, string Versie, string Omschrijving);

/// <summary>Installeert en werkt plugins bij met de pakketten die bij de server zitten (map "plugins" naast het programma).</summary>
public sealed class PluginUpdates(string dataMap, string pakketMap, PluginBeheer beheer)
{
    private sealed record Pakket(string Id, string Naam, string Omschrijving, string Versie, string Bestand, string Sha256);
    private readonly object slot = new();
    private string AutoPad => Path.Combine(dataMap, "plugins-auto.txt");

    public List<PluginUpdate> Lijst()
    {
        var pakketten = Pakketten();
        var auto = Automatisch();
        return [.. PluginCatalogus.Lees(Path.Combine(dataMap, "plugins")).Plugins.Select(p =>
        {
            var pakket = pakketten.GetValueOrDefault(p.Id);
            return new PluginUpdate(p.Id, pakket?.Versie, pakket is not null && IsNieuwer(pakket.Versie, p.Versie), auto.Contains(p.Id));
        })];
    }

    public List<PluginAanbod> Beschikbaar()
    {
        var geinstalleerd = PluginCatalogus.Lees(Path.Combine(dataMap, "plugins")).Plugins.Select(p => p.Id).ToHashSet();
        return [.. Pakketten().Values.Where(p => !geinstalleerd.Contains(p.Id) && File.Exists(Path.Combine(pakketMap, Path.GetFileName(p.Bestand))))
            .OrderBy(p => p.Naam, StringComparer.OrdinalIgnoreCase).Select(p => new PluginAanbod(p.Id, p.Naam, p.Versie, p.Omschrijving))];
    }

    /// <summary>Installeert het meegeleverde pakket: nieuw, nieuwer of opnieuw dezelfde versie. Null = niet meegeleverd.</summary>
    public async Task<PluginInstallatie?> BijwerkenAsync(string id, bool starten = true, CancellationToken ct = default)
    {
        if (Pakketten().GetValueOrDefault(id) is not { } pakket) return null;
        var pad = Path.Combine(pakketMap, Path.GetFileName(pakket.Bestand));
        if (!File.Exists(pad)) return null;
        await using var zip = File.OpenRead(pad);
        if (!Convert.ToHexString(await SHA256.HashDataAsync(zip, ct).ConfigureAwait(false)).Equals(pakket.Sha256, StringComparison.OrdinalIgnoreCase))
            throw new PluginPakketFout("Het meegeleverde pakket is beschadigd.");
        zip.Position = 0;
        return await beheer.InstalleerAsync(zip, starten, ct).ConfigureAwait(false);
    }

    /// <summary>Bij het starten van de server: plugins met automatisch bijwerken krijgen de nieuwere versie.</summary>
    public async Task WerkAutomatischBijAsync(Action<string, Exception> fout)
    {
        foreach (var p in Lijst().Where(p => p is { Automatisch: true, Nieuwer: true }))
        {
            try { await BijwerkenAsync(p.Id, starten: false).ConfigureAwait(false); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or PluginPakketFout)
            { fout($"Plugin {p.Id} kon niet automatisch worden bijgewerkt.", e); }
        }
    }

    public void ZetAutomatisch(string id, bool aan)
    {
        lock (slot)
        {
            var auto = Automatisch();
            if (aan) auto.Add(id); else auto.Remove(id);
            File.WriteAllLines(AutoPad, auto.Order(StringComparer.Ordinal));
        }
    }

    private HashSet<string> Automatisch()
        => File.Exists(AutoPad) ? [.. File.ReadAllLines(AutoPad).Where(PluginPakket.GeldigId)] : [];

    private static bool IsNieuwer(string nieuw, string oud)
        => Version.TryParse(nieuw, out var n) && (!Version.TryParse(oud, out var o) || n > o);

    private Dictionary<string, Pakket> Pakketten()
    {
        var catalogus = Path.Combine(pakketMap, "plugins-catalogus.json");
        if (!File.Exists(catalogus)) return [];
        try
        {
            using var json = JsonDocument.Parse(File.ReadAllText(catalogus));
            return json.RootElement.GetProperty("plugins").EnumerateArray()
                .Select(p => new Pakket(Tekst(p, "id"), Vrij(p, "naam") ?? Tekst(p, "id"), Vrij(p, "omschrijving") ?? "", Tekst(p, "versie"), Tekst(p, "bestand"), Tekst(p, "sha256")))
                .DistinctBy(p => p.Id).ToDictionary(p => p.Id);
        }
        catch (Exception e) when (e is JsonException or KeyNotFoundException or InvalidOperationException or IOException) { return []; }
    }

    private static string? Vrij(JsonElement p, string naam) => p.TryGetProperty(naam, out var w) ? w.GetString() : null;

    private static string Tekst(JsonElement p, string naam) => p.GetProperty(naam).GetString() ?? "";
}
