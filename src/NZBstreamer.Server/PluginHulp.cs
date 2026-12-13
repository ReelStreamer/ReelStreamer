using System.Text.Json;
using System.Text.Json.Serialization;
using System.Diagnostics;
using System.Net;
using NZBstreamer.Core.Downloaden;
using NZBstreamer.Core.Instellingen;
using NZBstreamer.Core.Nntp;
using NZBstreamer.Core.Nzb;
using NZBstreamer.Core.Plugins;
using NZBstreamer.Core.Rar;
using NZBstreamer.Core.Spotnet;
using NZBstreamer.Core.Streamen;
using NZBstreamer.Core.Metadata;
using NZBstreamer.Server;

namespace NZBstreamer.Server;

internal static class PluginHulp
{
    public static PluginManifest? Zoek(string data, string id) => PluginCatalogus.Lees(Path.Combine(data, "plugins")).Plugins.FirstOrDefault(p => p.Id == id);

    public static PluginGebruikersVoorkeuren VoorkeurenVoorClient(PluginManifest p, long gebruikerId, GebruikersOpslag users)
    {
        var schema = p.GebruikersInstellingen ?? [];
        var toegestane = schema.Select(i => i.Sleutel).ToHashSet(StringComparer.Ordinal);
        var waarden = users.LeesPluginVoorkeuren(gebruikerId, p.Id).Where(x => toegestane.Contains(x.Key)
            && schema.First(i => i.Sleutel == x.Key) is { } instelling
            && NZBstreamer.Core.Plugins.PluginInstellingen.Fout(instelling, x.Value) is null)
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
