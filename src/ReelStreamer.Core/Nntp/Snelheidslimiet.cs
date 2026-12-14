namespace ReelStreamer.Core.Nntp;

/// <summary>Gedeelde begrenzer voor al het verkeer met de newsserver, apart voor download en upload. 0 = onbeperkt.</summary>
public sealed class Snelheidslimiet
{
    private readonly Richting download = new();
    private readonly Richting upload = new();

    /// <summary>Limieten in MB/s (1 MB = 1.000.000 bytes, zoals in de bovenbalk).</summary>
    public void Stel(double downloadMBs, double uploadMBs)
    {
        download.Stel(downloadMBs);
        upload.Stel(uploadMBs);
    }

    public Task NaOntvangstAsync(int bytes, CancellationToken ct) => download.WachtAsync(bytes, ct);
    public Task VoorVerzendenAsync(int bytes, CancellationToken ct) => upload.WachtAsync(bytes, ct);

    private sealed class Richting
    {
        private readonly Lock slot = new();
        private double perSeconde;
        private long vrijOp;

        public void Stel(double mbPerSeconde)
        {
            lock (slot) { perSeconde = Math.Max(0, mbPerSeconde) * 1_000_000; vrijOp = 0; }
        }

        public Task WachtAsync(int bytes, CancellationToken ct)
        {
            TimeSpan wacht;
            lock (slot)
            {
                if (perSeconde <= 0 || bytes <= 0) return Task.CompletedTask;
                var nu = System.Diagnostics.Stopwatch.GetTimestamp();
                var frequentie = System.Diagnostics.Stopwatch.Frequency;
                vrijOp = Math.Max(nu, vrijOp) + (long)(bytes / perSeconde * frequentie);
                wacht = TimeSpan.FromSeconds((vrijOp - nu) / (double)frequentie);
            }
            return wacht > TimeSpan.FromMilliseconds(5) ? Task.Delay(wacht, ct) : Task.CompletedTask;
        }
    }
}
