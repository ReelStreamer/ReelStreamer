using System.Collections.Concurrent;
using System.Net;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Options;

namespace NZBstreamer.Server;

/// <summary>
/// De vertrouwde proxies: uit de instelling VertrouwdeProxies (vast) en wat de beheerder zelf toevoegt.
/// Een wijziging werkt meteen. De lijst hoort bij deze computer en gaat daarom niet mee in de export.
/// </summary>
public sealed class ProxyBeheer
{
    private readonly string pad;
    private readonly string[] vast;
    private readonly ILoggerFactory logboek;
    private readonly ConcurrentDictionary<IPAddress, bool> herkend = new();
    private string[] eigen;
    private ForwardedHeadersOptions opties;
    private volatile ForwardedHeadersMiddleware? verwerker;
    private RequestDelegate? volgende;

    public ProxyBeheer(string data, string? instelling, ILoggerFactory logboek)
    {
        this.logboek = logboek;
        pad = Path.Combine(data, "vertrouwde-proxies.txt");
        vast = VertrouwdeProxies.Delen(instelling);
        foreach (var fout in vast.Where(d => !VertrouwdeProxies.Geldig(d)))
            logboek.CreateLogger("Proxy").LogWarning("VertrouwdeProxies: '{Deel}' is geen adres of reeks en wordt genegeerd.", fout);
        eigen = File.Exists(pad) ? VertrouwdeProxies.Delen(File.ReadAllText(pad)) : [];
        opties = Maak();
    }

    public IReadOnlyList<string> Vast => vast;
    public IReadOnlyList<string> Eigen => eigen;

    /// <summary>Adressen die X-Forwarded-For stuurden maar niet vertrouwd zijn.</summary>
    public IReadOnlyList<string> Herkend => [.. herkend.Keys.Where(a => !VertrouwdeProxies.Vertrouwd(opties, a)).Select(a => a.ToString()).Order()];

    public void Bewaar(IReadOnlyList<string> adressen)
    {
        eigen = [.. adressen.Distinct(StringComparer.OrdinalIgnoreCase)];
        File.WriteAllText(pad, string.Join(',', eigen));
        opties = Maak();
        Bouw();
    }

    /// <summary>Hangt de verwerking in de aanvraagketen.</summary>
    public RequestDelegate Koppel(RequestDelegate next)
    {
        volgende = next;
        Bouw();
        return Verwerk;
    }

    private Task Verwerk(HttpContext ctx)
    {
        if (ctx.Request.Headers.ContainsKey("X-Forwarded-For") && ctx.Connection.RemoteIpAddress is { } adres)
        {
            if (adres.IsIPv4MappedToIPv6) adres = adres.MapToIPv4();
            if (!VertrouwdeProxies.Vertrouwd(opties, adres) && herkend.Count < 10 && herkend.TryAdd(adres, true))
                logboek.CreateLogger("Proxy").LogWarning("Verzoek via proxy {Adres}, die niet vertrouwd is. Is dit jouw proxy, voeg hem dan toe bij Serverinstellingen > Proxy.", adres);
        }
        return verwerker!.Invoke(ctx);
    }

    private ForwardedHeadersOptions Maak() => VertrouwdeProxies.Opties(string.Join(',', vast.Concat(eigen)));

    private void Bouw()
    {
        if (volgende is not null) verwerker = new ForwardedHeadersMiddleware(volgende, logboek, Options.Create(opties));
    }
}
