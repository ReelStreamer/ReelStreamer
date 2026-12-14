using ReelStreamer.Core.Streamen;
using ReelStreamer.Core.Bibliotheek;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Plugins;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

/// <summary>Nieuwe spots ophalen, daarna vooraf laden en de automatische bibliotheek bijwerken.</summary>
public sealed class SpotTaak(IServiceProvider diensten, InstellingenOpslag opslag) : IAchtergrondTaak
{
    public string Id => "spots";
    public string Naam => "Nieuwe spots ophalen";
    public TimeSpan Pauze => TimeSpan.FromMinutes(Math.Max(1, opslag.LeesInstellingen().AchtergrondOfStandaard.SyncMinuten));

    public async Task<int> RondeAsync(bool handmatig, CancellationToken ct)
    {
        var a = opslag.LeesInstellingen().AchtergrondOfStandaard;
        var verbindingen = diensten.GetRequiredService<Verbindingen>();
        if (!verbindingen.Ingesteld || (a.SyncMinuten <= 0 && !handmatig)) return 0;       // 0 minuten = alleen met de hand
        var index = diensten.GetRequiredService<SpotIndex>();
        var voorlader = diensten.GetRequiredService<SpotVoorlader>();
        var voor = index.MaxId();
        var nieuw = await diensten.GetRequiredService<SpotSync>().RondeAsync(ct);
        if (nieuw > 0) _ = diensten.GetRequiredService<PluginBeheer>().MeldGebeurtenisAsync("spots-nieuw", nieuw, ct);
        try { await voorlader.RondeAsync(a, voor, ct); }
        catch (Exception e) when (e is NntpFout or IOException) { }   // volgende ronde opnieuw
        return nieuw;
    }
}
