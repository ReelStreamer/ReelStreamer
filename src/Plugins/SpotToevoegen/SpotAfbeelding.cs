using System.Buffers.Binary;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>Poster bij een spot: PNG of JPEG die in één artikel past. Niet herschaald.</summary>
public sealed record SpotAfbeelding(byte[] Data, int Breedte, int Hoogte)
{
    public const int MaxBytes = 900_000;

    /// <returns>null als het geen bruikbare PNG of JPEG is.</returns>
    public static SpotAfbeelding? Lees(byte[] data)
    {
        if (data.Length is < 24 or > MaxBytes) return null;
        var maat = data.AsSpan().StartsWith((ReadOnlySpan<byte>)[0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A])
            ? (Getal(data, 16), Getal(data, 20))
            : JpegMaat(data);
        return maat is (> 0 and <= 10_000, > 0 and <= 10_000) ? new(data, maat.Item1, maat.Item2) : null;

        static int Getal(byte[] d, int positie) => BinaryPrimitives.ReadInt32BigEndian(d.AsSpan(positie, 4));
    }

    /// <summary>Loopt de JPEG-blokken af tot het SOF-blok met de afmetingen.</summary>
    private static (int, int) JpegMaat(byte[] d)
    {
        if (d[0] != 0xFF || d[1] != 0xD8) return default;
        for (var i = 2; i + 9 < d.Length && d[i] == 0xFF;)
        {
            var soort = d[i + 1];
            if (soort is >= 0xC0 and <= 0xCF and not (0xC4 or 0xC8 or 0xCC))
                return (d[i + 7] << 8 | d[i + 8], d[i + 5] << 8 | d[i + 6]);
            i += 2 + (d[i + 2] << 8 | d[i + 3]);
        }
        return default;
    }
}
