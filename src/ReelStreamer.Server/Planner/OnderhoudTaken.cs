using ReelStreamer.Core.Streamen;
using ReelStreamer.Core.Controle;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

public sealed class RetentieTaak(IServiceProvider diensten, InstellingenOpslag instellingen) : IAchtergrondTaak
{
    public string Id => "retentie";
    public string Naam => "Spots ouder dan de retentie verwijderen";
    public TimeSpan Pauze => TimeSpan.FromHours(6);

    public async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        if (instellingen.LeesInstellingen().Verbindingen.RetentieJaren is > 0 and var jaren)
            await diensten.GetRequiredService<SpotIndex>().VerwijderOuderDanAsync(DateTimeOffset.UtcNow.AddYears(-jaren), ct);
        return 0;
    }
}

public sealed class OpruimTaak(IServiceProvider diensten) : IAchtergrondTaak
{
    public string Id => "opruimen";
    public string Naam => "Downloads opruimen als de schijf vol raakt";

    public Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        diensten.GetRequiredService<OpruimWorker>().Ruim();
        return Task.FromResult(0);
    }
}

public sealed class BlacklistTaak(IServiceProvider diensten, InstellingenOpslag instellingen) : IAchtergrondTaak
{
    public string Id => "blacklist";
    public string Naam => "Centrale blacklist vernieuwen";
    public TimeSpan Pauze => TimeSpan.FromHours(1);

    public async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        var url = instellingen.LeesInstellingen().BlacklistUrl;
        if (url.Length == 0) return 0;
        var (_, bron, wanneer) = diensten.GetRequiredService<SpotIndex>().Zwartelijst();
        if (!handmatig && bron == url && wanneer is not null && DateTimeOffset.UtcNow - wanneer <= TimeSpan.FromHours(24)) return 0;
        await diensten.GetRequiredService<CentraleBlacklist>().BijwerkenAsync(url, ct);
        return 0;
    }
}

/// <summary>Usenet-controle (5.8): op het ingestelde uur elke opgeslagen NZB die aan de beurt is, één voor één.</summary>
public sealed class ControleTaak(IServiceProvider diensten, InstellingenOpslag instellingen) : IAchtergrondTaak
{
    public string Id => "controle";
    public string Naam => "Usenet-controle (bewaarde NZB's nog compleet?)";
    public TimeSpan Pauze => TimeSpan.FromMinutes(10);

    public async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        var c = instellingen.LeesInstellingen().ControleOfStandaard;
        var verbindingen = diensten.GetRequiredService<Verbindingen>();
        if (!verbindingen.Ingesteld || (!handmatig && (!c.Aan || DateTime.Now.Hour != c.Uur))) return 0;
        var controle = diensten.GetRequiredService<Beschikbaarheid>();
        var nzbs = diensten.GetRequiredService<NzbOpslag>();
        var aantal = 0;
        foreach (var id in nzbs.Ids().ToList())
        {
            if (ct.IsCancellationRequested || (!handmatig && DateTime.Now.Hour != c.Uur)) break;      // binnen het uur blijven
            if (!controle.IsAanDeBeurt(id, c.Dagen) || nzbs.Lees(id) is not { } nzb) continue;
            try { await controle.ControleerAsync(id, nzb, verbindingen.Sync, ct, c.NachtGelijktijdigeControles); aantal++; }
            catch (Exception e) when (e is NntpFout or IOException) { break; }                   // morgen verder
        }
        return aantal;
    }
}

public sealed class UpdateControleTaak(IServiceProvider diensten) : IAchtergrondTaak
{
    public string Id => "updates";
    public string Naam => "Server en webclient controleren op updates";
    public TimeSpan Pauze => TimeSpan.FromHours(6);

    public async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        await diensten.GetRequiredService<ServerUpdateWorker>().ControleerAsync(ct);
        return 0;
    }
}

public sealed class BijwerkTaak(IServiceProvider diensten) : IAchtergrondTaak
{
    public string Id => "bijwerken";
    public string Naam => "Server en webclient bijwerken";
    public TimeSpan Pauze => TimeSpan.FromHours(1);      // vaak genoeg om een smal tijdvak niet te missen

    public async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        await diensten.GetRequiredService<ServerUpdateWorker>().BijwerkenAsync(handmatig, ct);
        return 0;
    }
}
