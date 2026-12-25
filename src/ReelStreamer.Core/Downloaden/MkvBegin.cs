using System.Buffers.Binary;

namespace ReelStreamer.Core.Downloaden;

/// <summary>
/// Een MKV verwijst vooraan (SeekHead) naar zijn inhoudsopgave achteraan. Spelers springen daar bij het openen of hervatten
/// meteen heen, en dat stuk is er nog niet. Met een leeg blok (Void) op die plek lezen ze gewoon vooruit.
/// </summary>
internal static class MkvBegin
{
    private const uint Ebml = 0x1A45DFA3, Segment = 0x18538067, SeekHead = 0x114D9B74, Cluster = 0x1F43B675;
    private const int VoidKop = 9;                       // 1 byte soort + 8 bytes lengte

    public static List<(long Plek, byte[] Data)> ZonderVerwijzingen(Stream bron, long beschikbaar)
    {
        var uit = new List<(long, byte[])>();
        var kop = new byte[12];
        for (long plek = 0; plek + kop.Length <= beschikbaar;)
        {
            bron.Position = plek;
            bron.ReadExactly(kop);
            if (Element(kop) is not { } e || e.Soort == Cluster || plek == 0 && e.Soort != Ebml) break;
            if (e.Soort == Segment) { plek += e.Kop; continue; }              // het segment zelf: naar binnen
            if (e.Lengte < 0) break;
            if (e.Soort == SeekHead && e.Kop + e.Lengte >= VoidKop)
            {
                var leeg = new byte[VoidKop];
                leeg[0] = 0xEC;
                BinaryPrimitives.WriteInt64BigEndian(leeg.AsSpan(1), e.Kop + e.Lengte - VoidKop);
                leeg[1] = 0x01;                          // "lengte in 8 bytes"
                uit.Add((plek, leeg));
            }
            plek += e.Kop + e.Lengte;
        }
        return uit;
    }

    /// <summary>Soort (1-4 bytes) en lengte (1-8 bytes); lengte -1 = onbekend.</summary>
    private static (uint Soort, int Kop, long Lengte)? Element(ReadOnlySpan<byte> b)
    {
        var n = System.Numerics.BitOperations.LeadingZeroCount((uint)b[0]) - 24 + 1;
        if (n > 4) return null;
        uint soort = 0;
        for (var i = 0; i < n; i++) soort = soort << 8 | b[i];
        var m = System.Numerics.BitOperations.LeadingZeroCount((uint)b[n]) - 24 + 1;
        if (m > 8) return null;
        long lengte = b[n] & (0xFF >> m);
        var onbekend = lengte == 0xFF >> m;
        for (var i = 1; i < m; i++) { lengte = lengte << 8 | b[n + i]; onbekend &= b[n + i] == 0xFF; }
        return (soort, n + m, onbekend ? -1 : lengte);
    }
}
