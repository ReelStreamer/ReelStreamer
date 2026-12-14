using System.Net;
using System.Net.Sockets;
using System.Text;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;

namespace ReelStreamer.Server;

/// <summary>
/// Laat plugins de server in het eigen netwerk vinden: op een UDP-vraag "ReelStreamer?" volgt een antwoord met
/// naam, versie en poort. Er gaat niets geheims mee, en alleen apparaten in het eigen netwerk krijgen antwoord.
/// Uit te zetten met de instelling Vindbaar=false.
/// </summary>
internal sealed class Vindbaar(IServer server, IHostApplicationLifetime leven, IConfiguration configuratie, ILogger<Vindbaar> log) : BackgroundService
{
    public const int UdpPoort = 8101;
    public const string Vraag = "ReelStreamer?";
    private static readonly IPNetwork[] Eigen = [.. VertrouwdeProxies.EigenNetwerk.Split(',').Append("127.0.0.0/8").Select(r => IPNetwork.Parse(r))];

    public static bool MagAntwoord(IPAddress afzender)
    {
        var adres = afzender.IsIPv4MappedToIPv6 ? afzender.MapToIPv4() : afzender;
        return Eigen.Any(n => n.Contains(adres));
    }

    public static string Antwoord(string naam, string versie, int poort) =>
        $$"""{"dienst":"ReelStreamer","naam":"{{new string([.. naam.Where(c => char.IsLetterOrDigit(c) || c is '-' or '.' or '_')])}}","versie":"{{versie}}","poort":{{poort}}}""";

    /// <summary>De poort waarop de server voor anderen bereikbaar is; null als hij alleen op deze computer luistert.</summary>
    public static int? PoortVoorAnderen(IEnumerable<string> adressen) => adressen
        .Select(a => Uri.TryCreate(a.Replace("*", "0.0.0.0").Replace("+", "0.0.0.0"), UriKind.Absolute, out var u) ? u : null)
        .Where(u => u is { Scheme: "http" } && u.Host != "localhost" && !(IPAddress.TryParse(u.Host.Trim('[', ']'), out var ip) && IPAddress.IsLoopback(ip)))
        .Select(u => (int?)u!.Port).FirstOrDefault();

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (string.Equals(configuratie["Vindbaar"], "false", StringComparison.OrdinalIgnoreCase)) return;
        // Pas na het starten staan de adressen vast waarop de server luistert.
        var gestart = new TaskCompletionSource();
        using var _ = leven.ApplicationStarted.Register(() => gestart.TrySetResult());
        await gestart.Task.WaitAsync(stoppingToken).ConfigureAwait(false);
        if (PoortVoorAnderen(server.Features.Get<IServerAddressesFeature>()?.Addresses ?? []) is not { } poort) return;

        var antwoord = Encoding.UTF8.GetBytes(Antwoord(Environment.MachineName,
            typeof(Vindbaar).Assembly.GetName().Version?.ToString() ?? "0", poort));
        try
        {
            using var udp = new UdpClient(new IPEndPoint(IPAddress.Any, UdpPoort));
            while (!stoppingToken.IsCancellationRequested)
            {
                var bericht = await udp.ReceiveAsync(stoppingToken).ConfigureAwait(false);
                if (bericht.Buffer.Length == Vraag.Length && Encoding.ASCII.GetString(bericht.Buffer) == Vraag && MagAntwoord(bericht.RemoteEndPoint.Address))
                    await udp.SendAsync(antwoord, bericht.RemoteEndPoint, stoppingToken).ConfigureAwait(false);
            }
        }
        catch (SocketException e) { log.LogWarning("Zoeken in het netwerk staat uit: UDP-poort {Poort} is niet te gebruiken ({Fout}).", UdpPoort, e.SocketErrorCode); }
        catch (OperationCanceledException) { }
    }
}
