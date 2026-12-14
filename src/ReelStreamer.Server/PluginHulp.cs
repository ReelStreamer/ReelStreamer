using System.Text.Json;
using System.Text.Json.Serialization;
using System.Diagnostics;
using System.Net;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Plugins;
using ReelStreamer.Core.Rar;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Core.Streamen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Server;

namespace ReelStreamer.Server;

internal static class PluginHulp
{
    /// <summary>De bibliotheek is nog geen echte plugin, maar heeft wel dezelfde persoonlijke knop-instelling.</summary>
    private static readonly PluginManifest Bibliotheek = new("bibliotheek", "Bibliotheek", "1.0.0", "",
        GebruikersInstellingen: [new("knop", "aan", "Knop In bibliotheek tonen", JsonDocument.Parse("false").RootElement.Clone())]);

    public static PluginManifest? Zoek(string data, string id) => Alle(data).FirstOrDefault(p => p.Id == id);

    /// <summary>De geïnstalleerde plugins, plus de ingebouwde onderdelen met persoonlijke instellingen.</summary>
    public static IEnumerable<PluginManifest> Alle(string data)
    {
        var plugins = PluginCatalogus.Lees(Path.Combine(data, "plugins")).Plugins;
        return plugins.Any(p => p.Id == Bibliotheek.Id) ? plugins : plugins.Append(Bibliotheek);
    }

    /// <summary>Heeft de plugin een persoonlijke instelling "knop", dan verschijnen zijn knoppen alleen als die aan staat.</summary>
    public static bool KnopAan(PluginManifest p, long gebruikerId, GebruikersOpslag users)
        => p.GebruikersInstellingen?.Any(i => i.Sleutel == "knop") != true
            || VoorkeurenVoorClient(p, gebruikerId, users).Waarden.TryGetValue("knop", out var w) && w.ValueKind == JsonValueKind.True;

    public static PluginGebruikersVoorkeuren VoorkeurenVoorClient(PluginManifest p, long gebruikerId, GebruikersOpslag users)
    {
        var schema = p.GebruikersInstellingen ?? [];
        var toegestane = schema.Select(i => i.Sleutel).ToHashSet(StringComparer.Ordinal);
        var waarden = users.LeesPluginVoorkeuren(gebruikerId, p.Id).Where(x => toegestane.Contains(x.Key)
            && schema.First(i => i.Sleutel == x.Key) is { } instelling
            && ReelStreamer.Core.Plugins.PluginInstellingen.Fout(instelling, x.Value) is null)
            .ToDictionary(x => x.Key, x => x.Value, StringComparer.Ordinal);
        foreach (var instelling in schema)
            if (!waarden.ContainsKey(instelling.Sleutel) && instelling.Standaard is { } standaard) waarden[instelling.Sleutel] = standaard;
        return new PluginGebruikersVoorkeuren(p.Id, p.Naam, p.GebruikersInstellingen ?? [], waarden);
    }

    /// <summary>Mag een gewone gebruiker deze pluginroute aanroepen (gebruikersRoutes in het manifest)?</summary>
    public static bool GebruikerPad(string data, string path, string method)
    {
        var delen = path.Split('/', StringSplitOptions.RemoveEmptyEntries);
        if (delen.Length < 3 || delen[0] != "api" || delen[1] != "plugin") return false;
        var manifest = PluginCatalogus.Lees(Path.Combine(data, "plugins")).Plugins.FirstOrDefault(p => p.Id == delen[2]);
        if (manifest is null) return false;
        var gevraagd = "/" + string.Join('/', delen.Skip(3));
        return (manifest.GebruikersRoutes ?? []).Any(r => r.Methode.Equals(method, StringComparison.OrdinalIgnoreCase) && PastRoute(r.Pad, gevraagd));

        static bool PastRoute(string patroon, string pad)
        {
            var a = patroon.Split('/', StringSplitOptions.RemoveEmptyEntries); var b = pad.Split('/', StringSplitOptions.RemoveEmptyEntries);
            return a.Length == b.Length && a.Zip(b).All(x => x.First.StartsWith('{') && x.First.EndsWith('}') ? x.Second.Length > 0 : x.First == x.Second);
        }
    }
}
