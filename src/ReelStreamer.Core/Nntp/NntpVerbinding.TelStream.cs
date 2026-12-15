namespace ReelStreamer.Core.Nntp;

public sealed partial class NntpVerbinding
{
    private sealed class TelStream(Stream bron, Action<long> tel) : Stream
    {
        public override bool CanRead => bron.CanRead;
        public override bool CanSeek => bron.CanSeek;
        public override bool CanWrite => bron.CanWrite;
        public override long Length => bron.Length;
        public override long Position { get => bron.Position; set => bron.Position = value; }
        public override void Flush() => bron.Flush();
        public override Task FlushAsync(CancellationToken ct) => bron.FlushAsync(ct);
        public override int Read(byte[] buffer, int offset, int count) { var n = bron.Read(buffer, offset, count); if (n > 0) tel(n); return n; }
        public override int Read(Span<byte> buffer) { var n = bron.Read(buffer); if (n > 0) tel(n); return n; }
        public override int ReadByte() { var b = bron.ReadByte(); if (b >= 0) tel(1); return b; }
        public override async ValueTask<int> ReadAsync(Memory<byte> buffer, CancellationToken ct = default) { var n = await bron.ReadAsync(buffer, ct).ConfigureAwait(false); if (n > 0) tel(n); return n; }
        public override async Task<int> ReadAsync(byte[] buffer, int offset, int count, CancellationToken ct) { var n = await bron.ReadAsync(buffer.AsMemory(offset, count), ct).ConfigureAwait(false); if (n > 0) tel(n); return n; }
        public override void Write(byte[] buffer, int offset, int count) => bron.Write(buffer, offset, count);
        public override void Write(ReadOnlySpan<byte> buffer) => bron.Write(buffer);
        public override ValueTask WriteAsync(ReadOnlyMemory<byte> buffer, CancellationToken ct = default) => bron.WriteAsync(buffer, ct);
        public override Task WriteAsync(byte[] buffer, int offset, int count, CancellationToken ct) => bron.WriteAsync(buffer.AsMemory(offset, count), ct).AsTask();
        public override long Seek(long offset, SeekOrigin origin) => bron.Seek(offset, origin);
        public override void SetLength(long value) => bron.SetLength(value);
        protected override void Dispose(bool disposing) { if (disposing) bron.Dispose(); base.Dispose(disposing); }
        public override async ValueTask DisposeAsync() { await bron.DisposeAsync().ConfigureAwait(false); GC.SuppressFinalize(this); }
    }
}
