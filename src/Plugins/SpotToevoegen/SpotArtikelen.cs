using System.IO.Compression;
using System.Security.Cryptography;
using System.Text;
using System.Xml.Linq;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>Eén te plaatsen artikel. Regels zijn ruwe bytes zonder CRLF.</summary>
public sealed record Artikel(string Groep, string MessageId, string Onderwerp, IReadOnlyList<string> Koppen, IReadOnlyList<byte[]> Regels);

/// <summary>
/// Maakt de artikelen van een zelfondertekende spot (keyid 7): eerst de NZB, dan de spot zelf.
/// Formaat zoals Spotweb (BSD-3-Clause, zie THIRD-PARTY.md).
/// </summary>
public static class SpotArtikelen
{
    private const int MaxDeel = 900_000;

    public static IReadOnlyList<Artikel> Maak(RSA sleutel, SpotInvoer spot, byte[] nzb, long grootte, DateTimeOffset nu, SpotAfbeelding? afbeelding = null)
    {
        var publiek = sleutel.ExportParameters(false);
        var modulus = SpotB64(publiek.Modulus!);
        var stam = Convert.ToHexStringLower(SHA256.HashData([.. nzb, .. Encoding.UTF8.GetBytes($"{modulus}|{spot}|{nu.ToUnixTimeSeconds()}")]))[..26];
        var msgid = MetHashcash(stam);

        var gecomprimeerd = Comprimeer(nzb);
        var delen = gecomprimeerd.Chunk(MaxDeel).ToList();
        var nzbIds = delen.Select((_, i) => $"{stam}.nzb{i + 1}@spot.net").ToList();
        var afbeeldingId = $"{stam}.cover@spot.net";
        var image = afbeelding is null ? null : new XElement("Image", new XAttribute("Width", afbeelding.Breedte),
            new XAttribute("Height", afbeelding.Hoogte), new XElement("Segment", afbeeldingId));
        var xml = Encoding.ASCII.GetBytes(Xml(spot, grootte, nu, nzbIds, image));

        string Teken(byte[] data) => SpotB64(sleutel.SignData(data, HashAlgorithmName.SHA1, RSASignaturePadding.Pkcs1));
        var handtekening = Teken(Encoding.Latin1.GetBytes($"<{msgid}>"));
        var subs = string.Concat(spot.SubCats.Select(s => $"{s[0]}{int.Parse(s[1..]):00}"));
        var kop = $"{spot.Categorie}7{subs}.{grootte}.10.{nu.ToUnixTimeSeconds()}.{stam[..4]}.{stam[4..7]}";
        var kopHandtekening = Teken(Encoding.Latin1.GetBytes(spot.Titel + kop + spot.Afzender));
        var sleutelXml = $"<RSAKeyValue><Modulus>{Convert.ToBase64String(publiek.Modulus!)}</Modulus><Exponent>{Convert.ToBase64String(publiek.Exponent!)}</Exponent></RSAKeyValue>";

        var koppen = new List<string>
        {
            $"From: {spot.Afzender} <{modulus}.{handtekening}@{kop}.{kopHandtekening}>",
            $"X-User-Signature: {handtekening}", $"X-User-Key: {sleutelXml}", $"X-XML-Signature: {Teken(xml)}",
        };
        koppen.AddRange(xml.Chunk(900).Select(d => "X-XML: " + Encoding.ASCII.GetString(d)));

        var van = new[] { $"From: {spot.Afzender} <bestanden@spot.net>" };
        var uit = delen.Select((d, i) => new Artikel("alt.binaries.ftd", nzbIds[i], $"{stam} {i + 1}", van, BinaireRegels(d))).ToList();
        if (afbeelding is not null) uit.Add(new("alt.binaries.ftd", afbeeldingId, $"{stam} cover", van, BinaireRegels(afbeelding.Data)));
        var tekst = spot.Omschrijving.ReplaceLineEndings("\n").Split('\n')
            .SelectMany(r => r.Length == 0 ? [""] : r.Chunk(220).Select(c => new string(c)))
            .Select(Encoding.UTF8.GetBytes).ToList();
        uit.Add(new("free.pt", msgid, spot.Tag.Length > 0 ? $"{spot.Titel} | {spot.Tag}" : spot.Titel, koppen, tekst));
        return uit;
    }

    private static string Xml(SpotInvoer spot, long grootte, DateTimeOffset nu, List<string> nzbIds, XElement? image)
    {
        var categorie = new XElement("Category", $"{spot.Categorie:00}",
            spot.SubCats.Select(s => new XElement("Sub", $"{spot.Categorie:00}{s[0]}{int.Parse(s[1..]):00}")));
        var posting = new XElement("Posting",
            new XElement("Key", 7), new XElement("Created", nu.ToUnixTimeSeconds()), new XElement("Poster", spot.Afzender),
            new XElement("Tag", spot.Tag), new XElement("Size", grootte), new XElement("Title", spot.Titel),
            new XElement("Description", spot.Omschrijving.ReplaceLineEndings("\n").Replace("\n", "[br]")),
            spot.Website.Length > 0 ? new XElement("Website", spot.Website) : null,
            categorie, image, new XElement("NZB", nzbIds.Select(id => new XElement("Segment", id))));
        // Alleen ASCII op de draad: andere tekens als numerieke verwijzing.
        using var stroom = new MemoryStream();
        using (var schrijver = System.Xml.XmlWriter.Create(stroom, new() { Encoding = Encoding.ASCII, OmitXmlDeclaration = true }))
            new XElement("Spotnet", posting).Save(schrijver);
        return Encoding.ASCII.GetString(stroom.ToArray());
    }

    /// <summary>Message-ID waarvan de SHA-1 met twee nulbytes begint (hashcash die lezers eisen).</summary>
    private static string MetHashcash(string stam)
    {
        for (var teller = 0; teller < 5_000_000; teller++)
        {
            var id = $"{stam}.{teller}@spot.net";
            var hash = SHA1.HashData(Encoding.ASCII.GetBytes($"<{id}>"));
            if (hash[0] == 0 && hash[1] == 0) return id;
        }
        throw new InvalidOperationException("Geen geldig Message-ID gevonden.");
    }

    private static byte[] Comprimeer(byte[] data)
    {
        using var uit = new MemoryStream();
        using (var deflate = new DeflateStream(uit, CompressionLevel.SmallestSize, leaveOpen: true)) deflate.Write(data);
        return uit.ToArray();
    }

    /// <summary>=D voor '=', =C LF, =B CR, =A NUL; regels van 900 bytes die niet op een spatie eindigen.</summary>
    private static List<byte[]> BinaireRegels(byte[] data)
    {
        var gecodeerd = new List<byte>(data.Length + data.Length / 50);
        foreach (var b in data)
        {
            char? code = b switch { (byte)'=' => 'D', (byte)'\n' => 'C', (byte)'\r' => 'B', 0 => 'A', _ => null };
            if (code is { } c) { gecodeerd.Add((byte)'='); gecodeerd.Add((byte)c); }
            else gecodeerd.Add(b);
        }
        var regels = new List<byte[]>();
        for (var begin = 0; begin < gecodeerd.Count;)
        {
            var lengte = Math.Min(900, gecodeerd.Count - begin);
            while (lengte > 1 && gecodeerd[begin + lengte - 1] == ' ') lengte--;
            regels.Add([.. gecodeerd.GetRange(begin, lengte)]);
            begin += lengte;
        }
        return regels;
    }

    private static string SpotB64(byte[] data) => Convert.ToBase64String(data).Replace("/", "-s").Replace("+", "-p");
}
