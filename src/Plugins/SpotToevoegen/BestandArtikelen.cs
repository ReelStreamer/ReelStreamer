using System.Security.Cryptography;
using System.Text;
using System.Xml.Linq;
using ReelStreamer.Core.Yenc;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>Zet bestanden om in yEnc-artikelen en houdt de bijbehorende NZB bij. Leest per deel, niet alles tegelijk.</summary>
public sealed class BestandArtikelen(string afzender, int deelGrootte = 512 * 1024)
{
    private const string Groep = "alt.binaries.ftd";
    private static readonly XNamespace Ns = "http://www.newzbin.com/DTD/2003/nzb";
    private readonly XElement nzb = new(Ns + "nzb");

    public byte[] Nzb => Encoding.UTF8.GetBytes(nzb.ToString());

    public int AantalDelen(IEnumerable<FileInfo> bestanden)
        => bestanden.Sum(b => (int)((b.Length + deelGrootte - 1) / deelGrootte));

    public IEnumerable<Artikel> Maak(IEnumerable<FileInfo> bestanden)
    {
        var van = $"{afzender} <bestanden@spot.net>";
        foreach (var bestand in bestanden)
        {
            var onderwerp = $"\"{bestand.Name}\" yEnc";
            var segmenten = new XElement(Ns + "segments");
            nzb.Add(new XElement(Ns + "file", new XAttribute("poster", van), new XAttribute("date", DateTimeOffset.UtcNow.ToUnixTimeSeconds()),
                new XAttribute("subject", onderwerp), new XElement(Ns + "groups", new XElement(Ns + "group", Groep)), segmenten));
            var aantal = (int)((bestand.Length + deelGrootte - 1) / deelGrootte);
            var stam = Convert.ToHexStringLower(RandomNumberGenerator.GetBytes(16));
            using var bron = bestand.OpenRead();
            var buffer = new byte[deelGrootte];
            long begin = 0;
            for (var deel = 1; deel <= aantal; deel++)
            {
                var n = bron.ReadAtLeast(buffer, buffer.Length, throwOnEndOfStream: false);
                var id = $"{stam}.{deel}@spot.net";
                segmenten.Add(new XElement(Ns + "segment", new XAttribute("bytes", n), new XAttribute("number", deel), id));
                var regels = Yenc(buffer.AsSpan(0, n), bestand.Name, deel, aantal, begin, bestand.Length);
                yield return new(Groep, id, $"{onderwerp} ({deel}/{aantal})", [$"From: {van}"], regels);
                begin += n;
            }
        }
    }

    private static List<byte[]> Yenc(ReadOnlySpan<byte> data, string naam, int deel, int aantal, long begin, long grootte)
    {
        var regels = new List<byte[]>
        {
            Encoding.ASCII.GetBytes($"=ybegin part={deel} total={aantal} line=128 size={grootte} name={naam}"),
            Encoding.ASCII.GetBytes($"=ypart begin={begin + 1} end={begin + data.Length}"),
        };
        var regel = new List<byte>(130);
        foreach (var b in data)
        {
            var c = (byte)(b + 42);
            if (c is 0 or 9 or 10 or 13 or 32 or (byte)'=') { regel.Add((byte)'='); regel.Add((byte)(c + 64)); }
            else regel.Add(c);
            if (regel.Count >= 128) { regels.Add([.. regel]); regel.Clear(); }
        }
        if (regel.Count > 0) regels.Add([.. regel]);
        regels.Add(Encoding.ASCII.GetBytes($"=yend size={data.Length} part={deel} pcrc32={Crc32.Bereken(data.ToArray()):x8}"));
        return regels;
    }
}
