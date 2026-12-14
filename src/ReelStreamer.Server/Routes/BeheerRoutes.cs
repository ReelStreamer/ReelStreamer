using System.Text.Json;
using System.Text.Json.Serialization;
using System.Diagnostics;
using System.Net;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Plugins;
using ReelStreamer.Core.Rar;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Core.Streamen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Server;

namespace ReelStreamer.Server;

internal static class BeheerRoutes
{
    public static void MapBeheerRoutes(this WebApplication app, string data)
    {
        app.MapGet("/api/health", () => new Gezondheid("ok", typeof(Program).Assembly.GetName().Version?.ToString() ?? "0"));
        app.MapGet("/api/plugins", () => PluginCatalogus.Lees(Path.Combine(data, "plugins")).Plugins);
        // Plugins starten (3.1) zodra de server luistert; "PluginsStarten=false" zet dat uit.
        if (app.Configuration.GetValue("PluginsStarten", true))
            app.Lifetime.ApplicationStarted.Register(() => _ = Task.Run(async () =>
            {
                // Eerst bijwerken (na een serverupdate), dan pas starten.
                await app.Services.GetRequiredService<PluginUpdates>().WerkAutomatischBijAsync((melding, e) => app.Logger.LogWarning(e, "{Melding}", melding));
                app.Services.GetRequiredService<PluginBeheer>().StartAlles();
            }));
        app.MapPluginUpdates();
        app.MapGet("/api/plugins/status", (PluginBeheer beheer) => beheer.Status());
        app.MapGet("/api/onderhoud/wissen",(SpotIndex index,AfbeeldingCache afbeeldingen)=>Results.Json(new OnderhoudStatus(new(index.AantalSpots(),File.Exists(Path.Combine(data,"spots.db"))?new FileInfo(Path.Combine(data,"spots.db")).Length:0),afbeeldingen.Info()),ServerJson.Default.OnderhoudStatus));
        app.MapPost("/api/onderhoud/wissen",async (OnderhoudWissenVerzoek v,SpotIndex index,AfbeeldingCache afbeeldingen,MeilisearchZoeker meilisearch,CancellationToken ct)=>
        {
            if(v.Bevestiging!="WISSEN"||v.Onderdelen is null||v.Onderdelen.Count==0||v.Onderdelen.Any(x=>x is not("spots" or "afbeeldingen"))||v.Onderdelen.Distinct().Count()!=v.Onderdelen.Count)return Results.Json(new Melding("Kies onderdelen en typ WISSEN ter bevestiging."),ServerJson.Default.Melding,statusCode:400);
            try{if(v.Onderdelen.Contains("spots")){index.WisSpots();meilisearch.VraagHerindexering();}if(v.Onderdelen.Contains("afbeeldingen"))await afbeeldingen.WisAsync(ct);return Results.Json(new OnderhoudWissenAntwoord(v.Onderdelen,null),ServerJson.Default.OnderhoudWissenAntwoord);}
            catch(IOException){return Results.Json(new OnderhoudWissenAntwoord(v.Onderdelen,"Een of meer cachebestanden waren in gebruik; probeer opnieuw."),ServerJson.Default.OnderhoudWissenAntwoord,statusCode:500);}
        });
        app.MapPut("/api/plugins/{id}/status", async (string id, PluginStatusWijziging w, PluginBeheer beheer) =>
            await beheer.ZetIngeschakeldAsync(id, w.Ingeschakeld) ? Results.NoContent() : Results.NotFound());
        // Pluginbeheer (5.12): ZIP installeren / up- of downgraden (instellingen blijven), verwijderen (?gegevens=true: ook de gegevens).
        app.MapPost("/api/plugins", async (HttpContext ctx, PluginBeheer beheer, PluginInstellingen pluginInstellingen, InstellingenOpslag instellingen) =>
        {
            if (ctx.Request.ContentLength > PluginPakket.MaxZip) return Results.BadRequest(new Melding("Het pakket is groter dan 200 MB."));
            if (ctx.Features.Get<Microsoft.AspNetCore.Http.Features.IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } grens) grens.MaxRequestBodySize = PluginPakket.MaxZip + 1;
            try
            {
                var starten = app.Configuration.GetValue("PluginsStarten", true);
                var installatie = await beheer.InstalleerAsync(ctx.Request.Body, starten: false, ct: ctx.RequestAborted);
                NeemOudeSabnzbdOver(installatie.Plugin, pluginInstellingen, instellingen);
                if (starten) beheer.Start(installatie.Plugin);
                return Results.Ok(installatie);
            }
            catch (PluginPakketFout e) { return Results.BadRequest(new Melding(e.Message)); }
        });
    }

    /// <summary>Bij de eerste installatie van de SABnzbd-plugin gaan de oude serverinstellingen mee.</summary>
    internal static void NeemOudeSabnzbdOver(PluginManifest plugin, PluginInstellingen pluginInstellingen, InstellingenOpslag instellingen)
    {
        if (plugin.Id != "sabnzbd" || pluginInstellingen.HeeftOpgeslagen("sabnzbd")) return;
        var oud = instellingen.LeesInstellingen().SabnzbdOfStandaard;
        var sleutel = instellingen.LeesGeheimen().SabnzbdApiSleutel;
        if (!oud.Ingesteld || string.IsNullOrWhiteSpace(sleutel)) return;
        var json = JsonSerializer.SerializeToElement(new SabnzbdPluginInstellingen(oud.Url, sleutel, ""), ServerJson.Default.SabnzbdPluginInstellingen);
        pluginInstellingen.Bewaar(plugin, json.EnumerateObject().ToDictionary(p => p.Name, p => p.Value.Clone(), StringComparer.Ordinal));
    }
}
