using System.Collections.Concurrent;
using System.Net;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.Options;

namespace ReelStreamer.Server;

/// <summary>
/// De vertrouwde proxies: uit de instelling VertrouwdeProxies (vast) en wat de beheerder zelf toevoegt.
/// Een wijziging werkt meteen. De lijst hoort bij deze computer en gaat daarom niet mee in de export.
/// </summary>
public sealed class ProxyBeheer
{
    private readonly string pad;
    private readonly string[] vast;
    private const string NetwerkUit = "eigen-netwerk-uit";
    private static readonly object Verbinding = new();
    private readonly Func<IPAddress, bool> beschermd;
    private bool netwerkAan;
    private readonly ILoggerFactory logboek;
    private readonly ConcurrentDictionary<IPAddress, bool> herkend = new();
    private string[] eigen;
    private ForwardedHeadersOptions opties;
    private volatile ForwardedHeadersMiddleware? verwerker;
    private RequestDelegate? volgende;

    public ProxyBeheer(string data, string? instelling, ILoggerFactory logboek, Func<IPAddress, bool>? beschermd = null)
    {
        this.beschermd = beschermd ?? (_ => false);
        this.logboek = logboek;
        pad = Path.Combine(data, "vertrouwde-proxies.txt");
        vast = VertrouwdeProxies.Delen(instelling);
        foreach (var fout in vast.Where(d => !VertrouwdeProxies.Geldig(d)))
            logboek.CreateLogger("Proxy").LogWarning("VertrouwdeProxies: '{Deel}' is geen adres of reeks en wordt genegeerd.", fout);
        var bewaard = File.Exists(pad) ? VertrouwdeProxies.Delen(File.ReadAllText(pad)) : [];
        netwerkAan = !bewaard.Contains(NetwerkUit);
        eigen = [.. bewaard.Where(d => d != NetwerkUit)];
        opties = Maak();
    }

    public IReadOnlyList<string> Vast => vast;
    public bool EigenNetwerk => netwerkAan;
    public IReadOnlyList<string> Eigen => eigen;

    /// <summary>Adressen die X-Forwarded-For stuurden maar niet vertrouwd zijn.</summary>
    public IReadOnlyList<string> Herkend => [.. herkend.Keys.Where(a => !VertrouwdeProxies.Vertrouwd(opties, a)).Select(a => a.ToString()).Order()];

    public void Bewaar(IReadOnlyList<string> adressen, bool? eigenNetwerk = null)
    {
        netwerkAan = eigenNetwerk ?? netwerkAan;
        eigen = [.. adressen.Distinct(StringComparer.OrdinalIgnoreCase)];
        File.WriteAllText(pad, string.Join(',', netwerkAan ? eigen : [.. eigen, NetwerkUit]));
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
        ctx.Items[Verbinding] = ctx.Connection.RemoteIpAddress;
        return verwerker!.Invoke(ctx);
    }

    // Een andere computer mag zich niet als de server zelf (127.0.0.1) of als een DevLogin-adres voordoen: dan telt
    // de echte verbinding. Anders gaf een verzonnen adres toegang zonder wachtwoord.
    private Task Controleer(HttpContext ctx)
    {
        if (ctx.Items[Verbinding] is IPAddress echt && ctx.Connection.RemoteIpAddress is { } nu
            && !nu.Equals(echt) && (IPAddress.IsLoopback(nu) || beschermd(nu))
            && !IPAddress.IsLoopback(echt.IsIPv4MappedToIPv6 ? echt.MapToIPv4() : echt))
            ctx.Connection.RemoteIpAddress = echt;
        return volgende!(ctx);
    }

    private ForwardedHeadersOptions Maak()
        => VertrouwdeProxies.Opties(string.Join(',', vast.Concat(eigen).Append(EigenNetwerk ? VertrouwdeProxies.EigenNetwerk : "")));

    private void Bouw()
    {
        if (volgende is not null) verwerker = new ForwardedHeadersMiddleware(Controleer, logboek, Options.Create(opties));
    }
}
