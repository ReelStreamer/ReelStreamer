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
        try { await BibliotheekAsync(index, voorlader, verbindingen, ct); }
        catch (Exception e) when (e is NntpFout or IOException or UnauthorizedAccessException) { }
        return nieuw;
    }

    // Automatische bibliotheek (5.4): nieuwe films/afleveringen toevoegen, oude automatische weghalen.
    private async Task BibliotheekAsync(SpotIndex index, SpotVoorlader voorlader, Verbindingen verbindingen, CancellationToken ct)
    {
        var inst = opslag.LeesInstellingen();
        if (!inst.BibliotheekOfStandaard.Ingesteld) return;
        var nzbs = diensten.GetRequiredService<NzbOpslag>();
        var tmdb = diensten.GetRequiredService<Tmdb>();
        await new AutoBibliotheek(index, diensten.GetRequiredService<StrmBibliotheek>())
            .RondeAsync(inst.BibliotheekOfStandaard, ReleaseVoorkeurRoutes.Van(null, diensten.GetRequiredService<GebruikersOpslag>(), opslag),
                async (mid, c) =>
                {
                    try { var (u, id, _) = await SpotNzb.HaalAsync(voorlader, verbindingen.Sync, nzbs, index, mid, c); return u == SpotNzbUitslag.Ok ? id : null; }
                    catch (Exception e) when (e is ArtikelNietGevonden or InvalidDataException or NzbFout) { return null; }
                },
                inst.MetadataOfStandaard.Aan && tmdb.Ingesteld
                    ? async (titel, c) =>
                    {
                        try { return await tmdb.ZoekAsync(titel, c) is { } f ? (f.Titel, f.Jaar) : (null, null); }
                        catch (Exception e) when (e is TmdbFout or HttpRequestException) { return (null, null); }
                    }
                    : null,
                ct);
    }
}
