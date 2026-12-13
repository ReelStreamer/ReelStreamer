using System.Text.Json;
using System.Text.Json.Serialization;
using System.Diagnostics;
using System.Net;
using NZBstreamer.Core.Downloaden;
using NZBstreamer.Core.Instellingen;
using NZBstreamer.Core.Nntp;
using NZBstreamer.Core.Nzb;
using NZBstreamer.Core.Plugins;
using NZBstreamer.Core.Rar;
using NZBstreamer.Core.Spotnet;
using NZBstreamer.Core.Streamen;
using NZBstreamer.Core.Metadata;
using NZBstreamer.Server;

namespace NZBstreamer.Server;

internal static class Achtergrondtaken
{
    public static void MapAchtergrondtaken(this WebApplication app)
    {
        // Spot-sync op de achtergrond: elke N minuten (instelling Achtergrond.SyncMinuten; 0 = alleen met de hand),
        // daarna vooraf laden wat aanstaat. Configuratie "SpotSyncMinuten=0" zet de lus helemaal uit (tests).
        if (app.Configuration.GetValue("SpotSyncMinuten", 1) > 0)
            app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
            {
                var stop = app.Lifetime.ApplicationStopping;
                try
                {
                    await Task.Delay(TimeSpan.FromSeconds(10), stop);
                    var sync = app.Services.GetRequiredService<SpotSync>();          // pas nu: database openen na het opstarten
                    var voorlader = app.Services.GetRequiredService<SpotVoorlader>();
                    var index = app.Services.GetRequiredService<SpotIndex>();
                    var opslag = app.Services.GetRequiredService<InstellingenOpslag>();
                    var verbindingen = app.Services.GetRequiredService<Verbindingen>();
                    while (!stop.IsCancellationRequested)
                    {
                        var a = opslag.LeesInstellingen().AchtergrondOfStandaard;
                        if (verbindingen.Ingesteld && a.SyncMinuten > 0)
                        {
                            var voor = index.MaxId();
                            var nieuw = await sync.RondeAsync(stop);
                            if (nieuw > 0) _ = app.Services.GetRequiredService<PluginBeheer>().MeldGebeurtenisAsync("spots-nieuw", nieuw, stop);
                            try { await voorlader.RondeAsync(a, voor, stop); }
                            catch (Exception e) when (e is NntpFout or IOException) { }   // volgende ronde opnieuw
                            // Automatische bibliotheek (5.4): nieuwe films/afleveringen toevoegen, oude automatische weghalen.
                            var inst = opslag.LeesInstellingen();
                            if (inst.BibliotheekOfStandaard.Ingesteld)
                                try
                                {
                                    var nzbs = app.Services.GetRequiredService<NzbOpslag>();
                                    var tmdb = app.Services.GetRequiredService<NZBstreamer.Core.Metadata.Tmdb>();
                                    await new NZBstreamer.Core.Bibliotheek.AutoBibliotheek(index, app.Services.GetRequiredService<NZBstreamer.Core.Bibliotheek.StrmBibliotheek>())
                                        .RondeAsync(inst.BibliotheekOfStandaard, ReleaseVoorkeurRoutes.Van(null, app.Services.GetRequiredService<GebruikersOpslag>(), opslag),
                                            async (mid, c) =>
                                            {
                                                try { var (u, id, _) = await SpotNzb.HaalAsync(voorlader, verbindingen.Sync, nzbs, index, mid, c); return u == SpotNzbUitslag.Ok ? id : null; }
                                                catch (Exception e) when (e is ArtikelNietGevonden or InvalidDataException or NzbFout) { return null; }
                                            },
                                            inst.MetadataOfStandaard.Aan && tmdb.Ingesteld
                                                ? async (titel, c) =>
                                                {
                                                    try { return await tmdb.ZoekAsync(titel, c) is { } f ? (f.Titel, f.Jaar) : (null, null); }
                                                    catch (Exception e) when (e is NZBstreamer.Core.Metadata.TmdbFout or HttpRequestException) { return (null, null); }
                                                }
                                                : null,
                                            stop);
                                }
                                catch (Exception e) when (e is NntpFout or IOException or UnauthorizedAccessException) { }
                        }
                        await Task.Delay(TimeSpan.FromMinutes(Math.Max(1, a.SyncMinuten)), stop);
                    }
                }
                catch (OperationCanceledException) { }
            }));

        // Totalen van de overzichten klaarzetten (alle spots tellen duurt seconden), kort na het opstarten.
        if (app.Configuration.GetValue("SpotSyncMinuten", 1) > 0)
            app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
            {
                try
                {
                    await Task.Delay(TimeSpan.FromSeconds(3), app.Lifetime.ApplicationStopping);
                    app.Services.GetRequiredService<SpotIndex>().VoorverwarmOverzichten();
                }
                catch (OperationCanceledException) { }
                catch (Exception e) when (e is Microsoft.Data.Sqlite.SqliteException or ObjectDisposedException)
                { app.Logger.LogWarning("Overzichten vooraf tellen is niet gelukt ({Fout})", e.GetType().Name); }
            }));

        // Centrale blacklist: eens per dag vernieuwen als er een adres is ingesteld.
        app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
            {
                var stop = app.Lifetime.ApplicationStopping;
                try
                {
                    await Task.Delay(TimeSpan.FromSeconds(30), stop);                         // laat de server eerst opstarten
                    while (!stop.IsCancellationRequested)
                    {
                        var url = app.Services.GetRequiredService<InstellingenOpslag>().LeesInstellingen().BlacklistUrl;
                        if (url.Length > 0 && app.Services.GetRequiredService<SpotIndex>().Zwartelijst() is var (_, bron, wanneer)
                            && (bron != url || wanneer is null || DateTimeOffset.UtcNow - wanneer > TimeSpan.FromHours(24)))
                            try { await app.Services.GetRequiredService<CentraleBlacklist>().BijwerkenAsync(url, stop); }
                            catch (BlacklistFout) { }                                          // oude lijst blijft; straks opnieuw
                        await Task.Delay(TimeSpan.FromHours(24), stop);
                    }
                }
                catch (OperationCanceledException) { }
            }));

        // Usenet-controle (5.8): 's nachts (instelling Controle.Uur) elke opgeslagen NZB die aan de beurt is, één voor één.
        if (app.Configuration.GetValue("SpotSyncMinuten", 1) > 0)
            app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
            {
                var stop = app.Lifetime.ApplicationStopping;
                try
                {
                    while (!stop.IsCancellationRequested)
                    {
                        await Task.Delay(TimeSpan.FromMinutes(10), stop);
                        var c = app.Services.GetRequiredService<InstellingenOpslag>().LeesInstellingen().ControleOfStandaard;
                        var verbindingen = app.Services.GetRequiredService<Verbindingen>();
                        if (!c.Aan || !verbindingen.Ingesteld || DateTime.Now.Hour != c.Uur) continue;
                        var controle = app.Services.GetRequiredService<NZBstreamer.Core.Controle.Beschikbaarheid>();
                        var nzbs = app.Services.GetRequiredService<NzbOpslag>();
                        foreach (var id in nzbs.Ids().ToList())
                        {
                            if (stop.IsCancellationRequested || DateTime.Now.Hour != c.Uur) break;      // binnen het uur blijven
                            if (!controle.IsAanDeBeurt(id, c.Dagen) || nzbs.Lees(id) is not { } nzb) continue;
                            try { await controle.ControleerAsync(id, nzb, verbindingen.Sync, stop, c.NachtGelijktijdigeControles); }
                            catch (Exception e) when (e is NntpFout or IOException) { break; }                   // morgen verder
                        }
                    }
                }
                catch (OperationCanceledException) { }
            }));
    }
}
