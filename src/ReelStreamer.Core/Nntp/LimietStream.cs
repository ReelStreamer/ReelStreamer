namespace ReelStreamer.Core.Nntp;

/// <summary>Remt een NNTP-verbinding af volgens de gedeelde <see cref="Snelheidslimiet"/> (alleen de async-paden).</summary>
internal sealed class LimietStream(Stream bron, Snelheidslimiet limiet) : Stream
{
    public override bool CanRead => bron.CanRead;
    public override bool CanSeek => false;
    public override bool CanWrite => bron.CanWrite;
    public override long Length => throw new NotSupportedException();
    public override long Position { get => throw new NotSupportedException(); set => throw new NotSupportedException(); }

    public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default)
    {
        var n = await bron.ReadAsync(buffer, ct).ConfigureAwait(false);
        await limiet.NaOntvangstAsync(n, ct).ConfigureAwait(false);
        return n;
    }

    public override Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct)
        => ReadAsync(buffer.AsMemory(offset, count), ct).AsTask();

    public override async ValueTask WriteAsync(ReadOnlyMemory<byte> buffer, CancellationToken ct = default)
    {
        await limiet.VoorVerzendenAsync(buffer.Length, ct).ConfigureAwait(false);
        await bron.WriteAsync(buffer, ct).ConfigureAwait(false);
    }

    public override Task WriteAsync(byte[] buffer, int offset, int count, CancellationToken ct)
        => WriteAsync(buffer.AsMemory(offset, count), ct).AsTask();

    public override int Read(byte[] buffer, int offset, int count) => bron.Read(buffer, offset, count);
    public override void Write(byte[] buffer, int offset, int count) => bron.Write(buffer, offset, count);
    public override void Flush() => bron.Flush();
    public override Task FlushAsync(CancellationToken ct) => bron.FlushAsync(ct);
    public override long Seek(long offset, SeekOrigin origin) => throw new NotSupportedException();
    public override void SetLength(long value) => throw new NotSupportedException();
    protected override void Dispose(bool disposing) { if (disposing) bron.Dispose(); base.Dispose(disposing); }
    public override async ValueTask DisposeAsync() { await bron.DisposeAsync().ConfigureAwait(false); GC.SuppressFinalize(this); }
}
