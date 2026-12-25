namespace ReelStreamer.Core.Downloaden;

/// <summary>Een film die nog wordt uitgepakt. Schrijver: het uitpakken; lezers: de spelers.</summary>
public sealed class GroeiendeVideo(string pad, long grootte)
{
    private long geschreven;
    private volatile bool klaar;
    private volatile bool mislukt;
    private volatile bool startbaar;

    public string Pad => pad;
    public long Grootte => grootte;
    public long Geschreven => Interlocked.Read(ref geschreven);
    public bool Klaar => klaar;
    public bool Mislukt => mislukt;

    /// <summary>TS-spelers lezen even aan het einde om de duur te schatten: die krijgen meteen nee in plaats van te wachten.</summary>
    public bool WachtBijVooruitzoeken => Path.GetExtension(pad).ToLowerInvariant() is not (".ts" or ".m2ts");

    /// <summary>Stukjes die spelers anders te zien krijgen zolang de film groeit (zie <see cref="MkvBegin"/>).</summary>
    internal IReadOnlyList<(long Plek, byte[] Data)> Vervangen { get; private set; } = [];

    /// <summary>Genoeg om te beginnen: een klein stuk vooruit, en een bestand waarvan het begin genoeg is om te spelen.</summary>
    public bool GenoegOmTeStarten => !mislukt && (klaar || Geschreven >= Math.Clamp(grootte / 100, 4L << 20, 128L << 20) && (startbaar || (startbaar = SpeeltVanafBegin())));

    internal void Bijgeschreven(long tot) => Interlocked.Exchange(ref geschreven, tot);
    internal void Afgerond(bool gelukt) { if (gelukt) klaar = true; else mislukt = true; }

    public Stream Open() => new MeeleesStream(this);

    /// <summary>MKV en TS wel; MP4 alleen als de inhoudsopgave (moov) vooraan staat.</summary>
    private bool SpeeltVanafBegin()
    {
        var ext = Path.GetExtension(pad).ToLowerInvariant();
        if (ext is ".ts" or ".m2ts") return true;
        if (ext is ".mkv" or ".webm") { using var begin = Open(); Vervangen = MkvBegin.ZonderVerwijzingen(begin, Geschreven); return true; }
        if (ext is not (".mp4" or ".m4v" or ".mov")) return false;
        using var bron = Open();
        var kop = new byte[16];
        for (long plek = 0; plek + 16 <= Geschreven;)
        {
            bron.Position = plek;
            bron.ReadExactly(kop);
            var lengte = (long)System.Buffers.Binary.BinaryPrimitives.ReadUInt32BigEndian(kop);
            if (lengte == 1) lengte = System.Buffers.Binary.BinaryPrimitives.ReadInt64BigEndian(kop.AsSpan(8));
            if (kop.AsSpan(4, 4).SequenceEqual("moov"u8)) return plek + lengte <= Geschreven;
            if (lengte < 8 || kop.AsSpan(4, 4).SequenceEqual("mdat"u8)) return false;
            plek += lengte;
        }
        return false;
    }
}

/// <summary>Leest een groeiende film en wacht bij het einde van wat er al is, in plaats van te stoppen.</summary>
internal sealed class MeeleesStream(GroeiendeVideo video) : Stream
{
    private readonly FileStream bestand = new(video.Pad, FileMode.Open, FileAccess.Read, FileShare.ReadWrite | FileShare.Delete, 1, FileOptions.Asynchronous);
    private long plek;

    public override bool CanRead => true;
    public override bool CanSeek => true;
    public override bool CanWrite => false;
    public override long Length => video.Grootte;
    public override long Position { get => plek; set => plek = value; }

    public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default)
    {
        if (buffer.Length == 0 || plek >= Length) return 0;
        long er;
        while ((er = video.Geschreven - plek) <= 0)
        {
            if (video.Mislukt || video.Klaar) throw new IOException("Het uitpakken is gestopt.");
            await Task.Delay(100, ct).ConfigureAwait(false);
        }
        bestand.Position = plek;
        var n = await bestand.ReadAsync(buffer[..(int)Math.Min(buffer.Length, er)], ct).ConfigureAwait(false);
        foreach (var (begin, data) in video.Vervangen)
        {
            var van = Math.Max(begin, plek);
            var tot = Math.Min(begin + data.Length, plek + n);
            if (van < tot) data.AsSpan((int)(van - begin), (int)(tot - van)).CopyTo(buffer.Span[(int)(van - plek)..]);
        }
        plek += n;
        return n;
    }

    public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct) => ReadAsync(buffer.AsMemory(offset, count), ct).AsTask();
    public override int Read(byte[] buffer, int offset, int count) => ReadAsync(buffer.AsMemory(offset, count)).AsTask().GetAwaiter().GetResult();
    public override long Seek(long offset, SeekOrigin origin) => plek = offset + (origin == SeekOrigin.Current ? plek : origin == SeekOrigin.End ? Length : 0);
    public override void Flush() { }
    public override void SetLength(long value) => throw new NotSupportedException();
    public override void Write(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    protected override void Dispose(bool disposing) { if (disposing) bestand.Dispose(); base.Dispose(disposing); }
}

/// <summary>Schrijft de film en meldt pas daarna dat het stuk er staat.</summary>
internal sealed class MeeschrijfStream : Stream
{
    private readonly GroeiendeVideo video;
    private readonly FileStream bestand;
    private long tot;

    public MeeschrijfStream(GroeiendeVideo video)
    {
        this.video = video;
        bestand = new(video.Pad, FileMode.CreateNew, FileAccess.Write, FileShare.Read | FileShare.Delete, 0, FileOptions.Asynchronous);
    }

    public override async ValueTask WriteAsync(ReadOnlyMemory<byte> buffer, CancellationToken ct = default)
    {
        if (tot + buffer.Length > video.Grootte) throw new InvalidDataException("Er komt meer uit het archief dan verwacht.");
        await bestand.WriteAsync(buffer, ct).ConfigureAwait(false);
        video.Bijgeschreven(tot += buffer.Length);
    }

    public override Task WriteAsync(byte[] buffer, int offset, int count, CancellationToken ct) => WriteAsync(buffer.AsMemory(offset, count), ct).AsTask();
    public override void Write(byte[] buffer, int offset, int count) => WriteAsync(buffer.AsMemory(offset, count)).AsTask().GetAwaiter().GetResult();
    public override bool CanRead => false;
    public override bool CanSeek => false;
    public override bool CanWrite => true;
    public override long Length => tot;
    public override long Position { get => tot; set => throw new NotSupportedException(); }
    public override void Flush() { }
    public override int Read(byte[] buffer, int offset, int count) => throw new NotSupportedException();
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long value) => throw new NotSupportedException();
    protected override void Dispose(bool disposing) { if (disposing) bestand.Dispose(); base.Dispose(disposing); }
}
