using System.Net.Security;
using System.Net.Sockets;
using System.Text;
using ReelStreamer.Core.Nntp;

namespace ReelStreamer.Plugins.SpotToevoegen;

public sealed record PlaatsServer(string Host, int Poort, string Gebruiker, string Wachtwoord);

/// <summary>Plaatst artikelen met NNTP POST over TLS. Bestaat een artikel al, dan wordt het overgeslagen.</summary>
public static class NntpPlaatser
{
    public static async Task PlaatsAsync(PlaatsServer server, IEnumerable<Artikel> artikelen, Snelheidslimiet limiet, Action? geplaatst, CancellationToken ct)
    {
        using var tcp = new TcpClient();
        await tcp.ConnectAsync(server.Host, server.Poort, ct);
        await using var tls = new SslStream(tcp.GetStream());
        await tls.AuthenticateAsClientAsync(new SslClientAuthenticationOptions { TargetHost = server.Host }, ct);
        await PlaatsAsync(tls, server, artikelen, limiet, geplaatst, ct);
    }

    public static async Task PlaatsAsync(Stream stroom, PlaatsServer server, IEnumerable<Artikel> artikelen, Snelheidslimiet limiet, Action? geplaatst, CancellationToken ct)
    {
        using var lezer = new StreamReader(stroom, Encoding.Latin1, false, 4096, leaveOpen: true);

        async Task<int> Verwacht(params int[] codes)
        {
            var regel = await lezer.ReadLineAsync(ct) ?? "";
            var code = regel.Length >= 3 && int.TryParse(regel.AsSpan(0, 3), out var c) ? c : 0;
            if (code == 440) throw new IOException("De nieuwsserver staat posten niet toe (440).");
            return codes.Contains(code) ? code : throw new IOException($"De nieuwsserver gaf {code} terug.");
        }
        async Task<int> Commando(string regel, params int[] codes)
        {
            if (regel.Contains('\r') || regel.Contains('\n')) throw new IOException("Ongeldige NNTP-instelling.");
            await stroom.WriteAsync(Encoding.UTF8.GetBytes(regel + "\r\n"), ct);
            return await Verwacht(codes);
        }

        await Verwacht(200, 201);
        if (server.Gebruiker.Length > 0 && await Commando("AUTHINFO USER " + server.Gebruiker, 281, 381) == 381)
            await Commando("AUTHINFO PASS " + server.Wachtwoord, 281);
        foreach (var a in artikelen)
        {
            if (await Commando($"STAT <{a.MessageId}>", 223, 430) == 223) { geplaatst?.Invoke(); continue; }
            await Commando("POST", 340);
            using var bericht = new MemoryStream();
            void Regel(byte[] r) { if (r.Length > 0 && r[0] == '.') bericht.WriteByte((byte)'.'); bericht.Write(r); bericht.Write("\r\n"u8); }
            foreach (var k in new[] { $"Subject: {a.Onderwerp}", $"Newsgroups: {a.Groep}", $"Message-ID: <{a.MessageId}>",
                         "Content-Type: text/plain; charset=ISO-8859-1", "Content-Transfer-Encoding: 8bit" }.Concat(a.Koppen))
                Regel(Encoding.Latin1.GetBytes(k));
            bericht.Write("\r\n"u8);
            foreach (var r in a.Regels) Regel(r);
            bericht.Write(".\r\n"u8);
            await limiet.VoorVerzendenAsync((int)bericht.Length, ct);
            await stroom.WriteAsync(bericht.ToArray(), ct);
            await Verwacht(240);
            geplaatst?.Invoke();
        }
    }
}
