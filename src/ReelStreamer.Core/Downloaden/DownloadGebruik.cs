using System.Collections.Concurrent;

namespace ReelStreamer.Core.Downloaden;

/// <summary>Houdt bij welke downloads nu (of net nog) gelezen worden, zodat opruimen ze overslaat.</summary>
public sealed class DownloadGebruik(TimeProvider? klok = null)
{
    private readonly TimeProvider klok = klok ?? TimeProvider.System;
    private readonly ConcurrentDictionary<string, (int Actief, DateTimeOffset Laatst, DateTimeOffset BeschermdTot)> stand = new(StringComparer.Ordinal);
    /// <summary>Na het laatste verzoek: een gepauzeerde film vraagt een tijd niets op.</summary>
    public static readonly TimeSpan Nazorg = TimeSpan.FromHours(1);

    public void Start(string id) => Wijzig(id, 1, TimeSpan.Zero);
    public void Stop(string id) => Wijzig(id, -1, TimeSpan.Zero);
    public void Bescherm(string id, TimeSpan duur) => Wijzig(id, 0, duur);

    public DateTimeOffset? LaatstGebruikt(string id) => stand.TryGetValue(id, out var s) ? s.Laatst : null;

    /// <summary>Wordt er op dit moment gelezen, of is hij gereserveerd (verplaatsen)?</summary>
    public bool Bezet(string id) => stand.TryGetValue(id, out var s) && (s.Actief > 0 || klok.GetUtcNow() < s.BeschermdTot);

    public bool InGebruik(string id)
        => stand.TryGetValue(id, out var s) && (s.Actief > 0 || klok.GetUtcNow() - s.Laatst < Nazorg || klok.GetUtcNow() < s.BeschermdTot);

    private void Wijzig(string id, int verschil, TimeSpan bescherm)
    {
        var nu = klok.GetUtcNow();
        stand.AddOrUpdate(id, _ => (Math.Max(0, verschil), nu, nu + bescherm),
            (_, s) => (Math.Max(0, s.Actief + verschil), nu, s.BeschermdTot > nu + bescherm ? s.BeschermdTot : nu + bescherm));
    }
}
