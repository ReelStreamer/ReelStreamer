using System.Collections.Concurrent;
using ReelStreamer.Core.Nntp;

namespace ReelStreamer.Core.Streamen;

/// <param name="Ontvangen">Bytes van Usenet voor deze titel, sinds de meting begon.</param>
/// <param name="Verzonden">Bytes naar de speler(s), sinds de meting begon.</param>
public sealed record StreamStand(string Id, long Ontvangen, long Verzonden, long Begin);

/// <summary>Meet per titel hoeveel er van Usenet komt en naar de speler gaat, zolang iemand hem afspeelt.</summary>
public sealed class StreamVerkeer(Func<long>? klok = null)
{
    /// <summary>Spelers halen een film in stukken op: zo lang blijft een titel staan tussen twee aanvragen.</summary>
    public const long NaloopMs = 30_000;

    private sealed class Meter(long nu)
    {
        public readonly long Begin = nu;
        public long Ontvangen, Verzonden, Laatst = nu;
        public int Open;
    }

    private readonly ConcurrentDictionary<string, Meter> meters = new();
    private readonly Func<long> klok = klok ?? (() => Environment.TickCount64);

    /// <summary>Een speler vraagt een stuk film op. De teruggave sluit de aanvraag af.</summary>
    public IDisposable Open(string id)
    {
        lock (meters)                       // niet tegelijk met opruimen
        {
            Opruimen();
            var m = meters.GetOrAdd(id, _ => new Meter(klok()));
            Interlocked.Increment(ref m.Open);
            Interlocked.Exchange(ref m.Laatst, klok());
            return new Sluiter(() => { Interlocked.Exchange(ref m.Laatst, klok()); Interlocked.Decrement(ref m.Open); });
        }
    }

    public void Verzonden(string id, long aantal) { if (meters.TryGetValue(id, out var m)) Interlocked.Add(ref m.Verzonden, aantal); }

    /// <summary>Telt alleen voor titels die iemand afspeelt: een gewone download hoort hier niet.</summary>
    public void Ontvangen(string id, long aantal) { if (meters.TryGetValue(id, out var m)) Interlocked.Add(ref m.Ontvangen, aantal); }

    public IArtikelBron Meet(string id, IArtikelBron bron) => new TelBron(bron, n => Ontvangen(id, n));

    /// <summary>De titels die nu worden afgespeeld, de oudste eerst.</summary>
    public IReadOnlyList<StreamStand> Lees()
    {
        lock (meters) Opruimen();
        return [.. meters.Where(p => Interlocked.Read(ref p.Value.Verzonden) > 0).OrderBy(p => p.Value.Begin).ThenBy(p => p.Key, StringComparer.Ordinal)
            .Select(p => new StreamStand(p.Key, Interlocked.Read(ref p.Value.Ontvangen), Interlocked.Read(ref p.Value.Verzonden), p.Value.Begin))];
    }

    private void Opruimen()
    {
        foreach (var (id, m) in meters)
            if (Volatile.Read(ref m.Open) == 0 && klok() - Interlocked.Read(ref m.Laatst) > NaloopMs) meters.TryRemove(id, out _);
    }

    private sealed class Sluiter(Action sluit) : IDisposable
    {
        private Action? sluit = sluit;
        public void Dispose() => Interlocked.Exchange(ref sluit, null)?.Invoke();
    }

    private sealed class TelBron(IArtikelBron bron, Action<long> tel) : IArtikelBron
    {
        public async Task<byte[]> HaalBodyAsync(string messageId, CancellationToken ct = default) => Tel(await bron.HaalBodyAsync(messageId, ct).ConfigureAwait(false));
        public async Task<byte[]> HaalBodyAsync(string messageId, int maxBytes, CancellationToken ct = default) => Tel(await bron.HaalBodyAsync(messageId, maxBytes, ct).ConfigureAwait(false));
        public Task<bool> BestaatAsync(string messageId, CancellationToken ct = default) => bron.BestaatAsync(messageId, ct);
        private byte[] Tel(byte[] artikel) { tel(artikel.Length); return artikel; }
    }
}
