using System.Collections.Concurrent;
using System.Net;
using Microsoft.AspNetCore.HttpOverrides;

namespace NZBstreamer.Server;

/// <summary>
/// Achter een proxy: neem het adres van de bezoeker en http/https over uit X-Forwarded-*. Een proxy op dezelfde
/// computer is vanzelf vertrouwd; andere alleen via de instelling VertrouwdeProxies (komma-gescheiden, los adres
/// of reeks zoals 10.0.0.0/8). Een heel netwerk vanzelf vertrouwen zou iedereen daarop een ander adres laten kiezen.
/// </summary>
internal static class VertrouwdeProxies
{
    public static ForwardedHeadersOptions Opties(string? instelling, Action<string>? onleesbaar = null)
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
        foreach (var deel in (instelling ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
        {
            if (IPAddress.TryParse(deel, out var adres)) opties.KnownProxies.Add(adres);
            else if (System.Net.IPNetwork.TryParse(deel, out var reeks)) opties.KnownIPNetworks.Add(reeks);
            else onleesbaar?.Invoke(deel);
        }
        return opties;
    }

    public static bool Vertrouwd(ForwardedHeadersOptions opties, IPAddress adres)
    {
        if (adres.IsIPv4MappedToIPv6) adres = adres.MapToIPv4();
        return IPAddress.IsLoopback(adres) || opties.KnownProxies.Contains(adres) || opties.KnownIPNetworks.Any(n => n.Contains(adres));
    }

    public static void UseVertrouwdeProxies(this WebApplication app)
    {
        var opties = Opties(app.Configuration["VertrouwdeProxies"],
            deel => app.Logger.LogWarning("VertrouwdeProxies: '{Deel}' is geen adres of reeks en wordt genegeerd.", deel));
        var gemeld = new ConcurrentDictionary<IPAddress, bool>();
        // Wie een proxy gebruikt zonder die op te geven, ziet in het logboek welke instelling nodig is.
        app.Use((ctx, next) =>
        {
            if (ctx.Request.Headers.ContainsKey("X-Forwarded-For") && ctx.Connection.RemoteIpAddress is { } adres
                && !Vertrouwd(opties, adres) && gemeld.Count < 10 && gemeld.TryAdd(adres, true))
                app.Logger.LogWarning("Verzoek via proxy {Adres}, die niet vertrouwd is. Is dit jouw proxy, zet dan VertrouwdeProxies={Adres}.", adres, adres);
            return next(ctx);
        });
        app.UseForwardedHeaders(opties);
    }
}
