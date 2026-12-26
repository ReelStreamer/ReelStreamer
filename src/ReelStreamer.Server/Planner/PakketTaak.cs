using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

/// <summary>Zoekt uit welke afleveringen er in seizoenspakketten zitten, nieuwste eerst. Alleen als niemand kijkt of downloadt.</summary>
public sealed class PakketTaak(IServiceProvider diensten) : IAchtergrondTaak
{
    private const int PerRonde = 200;         // ruim: elke ronde wacht op zijn traagste pakket
    private static readonly TimeSpan Kijken = TimeSpan.FromSeconds(1);
    private Queue<AfleveringSpot> wachtrij = new();

    public string Id => "pakketten";
    public string Naam => "Afleveringen in seizoenspakketten opzoeken";
    public bool InPakketjes => true;
    public long? TeGaan => Volatile.Read(ref wachtrij).Count;

    public async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        if (!diensten.GetRequiredService<Verbindingen>().Ingesteld || !Rustig()) return 0;
        // De lijst maken leest alle pakketten langs; daarom pas opnieuw als hij op is.
        if (wachtrij.Count == 0) Volatile.Write(ref wachtrij, new(diensten.GetRequiredService<SpotIndex>().PakkettenTeLezen(ct)));
        var werk = wachtrij.Take(PerRonde).ToList();
        if (werk.Count == 0) return 0;

        using var stop = CancellationTokenSource.CreateLinkedTokenSource(ct);
        var lezen = diensten.GetRequiredService<PakketLezer>().LeesAsync(werk, stop.Token);
        while (await Task.WhenAny(lezen, Task.Delay(Kijken, ct)) != lezen)
            if (!Rustig()) { stop.Cancel(); break; }         // iemand begint te kijken: meteen plaatsmaken
        try { await lezen; }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested) { return Opnieuw(); }
        catch { Opnieuw(); throw; }
        for (var i = 0; i < werk.Count; i++) wachtrij.Dequeue();
        return werk.Count;
    }

    // Halverwege gestopt: de lijst opnieuw maken, dan valt eruit wat al gelezen is.
    private int Opnieuw()
    {
        Volatile.Write(ref wachtrij, new());
        return 0;
    }

    private bool Rustig() => diensten.GetRequiredService<ActieveStreams>().Aantal == 0 && !diensten.GetRequiredService<DownloadBeheer>().Bezig;
}
