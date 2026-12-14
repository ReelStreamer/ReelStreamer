using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace ReelStreamer.Server;

/// <summary>
/// Achter een proxy: neem het adres van de bezoeker en http/https over uit X-Forwarded-*. Een proxy op dezelfde
/// computer is altijd vertrouwd, het eigen netwerk standaard ook. Van buiten alleen wat is opgegeven: alles
/// vertrouwen zou iedere bezoeker zelf zijn adres laten kiezen.
/// </summary>
internal static class VertrouwdeProxies
{
    /// <summary>De adresreeksen die alleen op een eigen netwerk voorkomen.</summary>
    public const string EigenNetwerk = "10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,fc00::/7";

    public static string[] Delen(string? lijst)
        => (lijst ?? "").Split([',', '\r', '\n'], StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);

    /// <summary>Een adres, of een reeks die niet zo ruim is dat vrijwel iedereen erin valt.</summary>
    public static bool Geldig(string deel)
    {
        if (!deel.Contains('/')) return IPAddress.TryParse(deel, out _);
        return System.Net.IPNetwork.TryParse(deel, out var reeks)
            && reeks.PrefixLength >= (reeks.BaseAddress.AddressFamily == System.Net.Sockets.AddressFamily.InterNetwork ? 8 : reeks.BaseAddress.IsIPv6UniqueLocal ? 7 : 29);
    }

    public static ForwardedHeadersOptions Opties(string? lijst)
    {
        var opties = new ForwardedHeadersOptions
        {
            ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto,
            ForwardLimit = null, // Terug door de keten tot het eerste adres dat niet vertrouwd is.
        };
        opties.KnownProxies.Clear();
        opties.KnownIPNetworks.Clear();
        opties.KnownProxies.Add(IPAddress.Loopback);
        opties.KnownProxies.Add(IPAddress.IPv6Loopback);
        foreach (var deel in Delen(lijst).Where(Geldig))
        {
            if (deel.Contains('/')) opties.KnownIPNetworks.Add(System.Net.IPNetwork.Parse(deel));
            else opties.KnownProxies.Add(IPAddress.Parse(deel));
        }
        return opties;
    }

    public static bool Vertrouwd(ForwardedHeadersOptions opties, IPAddress adres)
    {
        if (adres.IsIPv4MappedToIPv6) adres = adres.MapToIPv4();
        return IPAddress.IsLoopback(adres) || opties.KnownProxies.Contains(adres) || opties.KnownIPNetworks.Any(n => n.Contains(adres));
    }
}
