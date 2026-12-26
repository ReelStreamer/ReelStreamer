namespace ReelStreamer.Server;

/// <summary>Stand van een taak sinds de server draait.</summary>
public sealed record TaakStatus(string Id, string Naam, bool Aan, int VanUur, int TotUur, bool Bezig, bool Gestopt, long Gedaan, long? TeGaan, DateTimeOffset? Laatst, string? Fout);

/// <summary>De lus van één taak, met nu starten en stoppen.</summary>
public sealed class TaakLoop(IAchtergrondTaak taak, PlannerOpslag opslag, ILogger logger)
{
    private static readonly TimeSpan Opstarten = TimeSpan.FromSeconds(15), Kijken = TimeSpan.FromSeconds(30), Tussen = TimeSpan.FromMilliseconds(200);

    private readonly SemaphoreSlim start = new(0, 1);
    private readonly Lock slot = new();
    private CancellationTokenSource? ronde;
    private bool bezig, gestopt, handmatig;
    private long gedaan;
    private DateTimeOffset? laatst;
    private string? fout;

    public IAchtergrondTaak Taak => taak;

    public TaakStatus Status()
    {
        var i = opslag.Lees(taak.Id);
        var teGaan = taak.TeGaan;
        lock (slot) return new TaakStatus(taak.Id, taak.Naam, i.Aan, i.VanUur, i.TotUur, bezig, gestopt, gedaan, teGaan, laatst, fout);
    }

    public void NuStarten()
    {
        lock (slot)
        {
            (gestopt, handmatig) = (false, true);
            if (start.CurrentCount == 0) start.Release();
        }
    }

    /// <summary>Breekt de huidige ronde af en wacht tot "nu starten" (of een herstart van de server).</summary>
    public void Stop()
    {
        lock (slot)
        {
            (gestopt, handmatig) = (true, false);
            ronde?.Cancel();
        }
    }

    public async Task DraaiAsync(bool automatisch, CancellationToken ct)
    {
        try
        {
            var wacht = Opstarten;
            while (true)
            {
                await start.WaitAsync(wacht, ct);
                wacht = Kijken;
                if (handmatig || (automatisch && !gestopt && opslag.Lees(taak.Id).MagNu(DateTime.Now.Hour))) wacht = await RondeAsync(ct);
            }
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested) { }
    }

    private async Task<TimeSpan> RondeAsync(CancellationToken ct)
    {
        using var eigen = CancellationTokenSource.CreateLinkedTokenSource(ct);
        bool metKnop;
        lock (slot) (ronde, bezig, metKnop) = (eigen, true, handmatig);
        try
        {
            var aantal = await taak.RondeAsync(metKnop, eigen.Token);
            var meer = taak.InPakketjes && aantal > 0;
            lock (slot)
            {
                (gedaan, laatst, fout) = (gedaan + aantal, DateTimeOffset.Now, null);
                if (!meer) handmatig = false;       // met de knop gestart: de hele wachtrij afwerken
            }
            return meer ? Tussen : taak.Pauze;
        }
        catch (Exception e) when (!ct.IsCancellationRequested)
        {
            if (eigen.IsCancellationRequested) return Kijken;       // met de knop gestopt
            // Bij internetbronnen alleen de code, niet de tekst: het adres kan een sleutel bevatten.
            logger.LogWarning("Taak {Taak} mislukt: {Soort} {Reden}", taak.Id, e.GetType().Name,
                e is HttpRequestException web ? (int?)web.StatusCode : e is IOException or ReelStreamer.Core.Nntp.NntpFout ? e.Message : null);
            lock (slot) (fout, handmatig) = ("De bron gaf een fout; later opnieuw.", false);
            return taak.Pauze;
        }
        finally { lock (slot) (ronde, bezig) = (null, false); }
    }
}
