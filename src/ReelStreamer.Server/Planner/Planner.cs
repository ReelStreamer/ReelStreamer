namespace ReelStreamer.Server;

/// <summary>Draait elke taak in zijn eigen tempo, naast elkaar, zodat een trage bron de andere niet ophoudt.</summary>
public sealed class Planner(IEnumerable<IAchtergrondTaak> taken, PlannerOpslag opslag, ILogger<Planner> logger, bool automatisch) : BackgroundService
{
    private readonly List<TaakLoop> lussen = [.. taken.Select(t => new TaakLoop(t, opslag, logger))];

    public List<TaakStatus> Status() => [.. lussen.Select(l => l.Status())];

    public TaakLoop? Zoek(string id) => lussen.FirstOrDefault(l => l.Taak.Id == id);

    protected override Task ExecuteAsync(CancellationToken stoppingToken) => Task.WhenAll(lussen.Select(l => l.DraaiAsync(automatisch, stoppingToken)));
}
