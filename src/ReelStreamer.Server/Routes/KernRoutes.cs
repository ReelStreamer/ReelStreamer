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

internal static class KernRoutes
{
    public static void MapKernRoutes(this WebApplication app)
    {
        // Kern-API voor plugins: alleen met het eigen token van de plugin (kop X-Plugin-Token).
        app.MapGet("/api/kern/snelheid", (HttpRequest req, PluginBeheer beheer, InstellingenOpslag opslag) => KernPlugin(req, beheer) is null
            ? Results.Unauthorized() : Results.Json(opslag.LeesInstellingen().SnelheidOfStandaard, SnelheidJson.Default.SnelheidInstellingen));
        app.MapGet("/api/kern/instellingen", (HttpRequest req, PluginBeheer beheer, PluginInstellingen opslag, InstellingenOpslag kern) =>
            beheer.VanToken(req.Headers["X-Plugin-Token"].FirstOrDefault()) is { } m ? Results.Ok(NieuwsAccount.Vul(m.Id, opslag.VoorPlugin(m), kern)) : Results.Unauthorized());
        PluginManifest? KernPlugin(HttpRequest req, PluginBeheer beheer) => beheer.VanToken(req.Headers["X-Plugin-Token"].FirstOrDefault());
        app.MapPost("/api/kern/meldingen", async (HttpRequest req, PluginBeheer beheer, MeldingenOpslag opslag, IWensMeldingenVerzender verzender, CancellationToken ct) =>
        {
            if (KernPlugin(req, beheer) is null) return Results.Unauthorized();
            var m = await req.ReadFromJsonAsync(ServerJson.Default.MeldingAanmaken, ct);
            if (m is null) return Results.BadRequest();
            var id = opslag.VoegToe(m);
            if (m.Soort is "wens" or "wens-aflevering")
            {
                await verzender.VerstuurAsync("email", m.Titel, m.Tekst, ct);
                await verzender.VerstuurAsync("telegram", m.Titel, m.Tekst, ct);
            }
            return Results.Ok(new { id });
        });
        app.MapGet("/api/kern/spots", (HttpRequest req, PluginBeheer beheer, SpotIndex index, string? tekst, string? categorie, string? groep, string? sinds, int? pagina, int? perPagina) =>
        {
            if (KernPlugin(req, beheer) is null) return Results.Unauthorized();
            DateTimeOffset? vanaf = DateTimeOffset.TryParse(sinds, out var datum) ? datum : null;
            return Results.Ok(index.Zoek(new SpotZoekVraag(Tekst: tekst, Categorie: int.TryParse(categorie, out var c) ? c : null, Groep: groep, Pagina: pagina ?? 1, PerPagina: perPagina ?? 50, Gegroepeerd: groep is not null, Sinds: vanaf)));
        });
        app.MapGet("/api/kern/tmdb/zoeken", async (HttpRequest req, PluginBeheer beheer, InstellingenOpslag settings, ReelStreamer.Core.Metadata.Tmdb tmdb, CancellationToken ct) =>
        {
            if (KernPlugin(req, beheer) is null) return Results.Unauthorized();
            var tekst=req.Query["tekst"].FirstOrDefault(); var soort=req.Query["soort"].FirstOrDefault();
            if(string.IsNullOrWhiteSpace(tekst))return Results.BadRequest(new Melding("Zoektekst ontbreekt."));
            if (!settings.LeesInstellingen().MetadataOfStandaard.Aan || !tmdb.Ingesteld) return Results.Conflict(new Melding("Zet Extra metadata aan en vul een TMDB-sleutel in."));
            try { return Results.Json(await tmdb.ZoekLijstAsync(tekst, soort, ct), ServerJson.Default.IReadOnlyListTmdbTreffer); }
            catch (ReelStreamer.Core.Metadata.TmdbFout e) { return Results.Json(new Melding("TMDB zoeken is niet beschikbaar."), ServerJson.Default.Melding, statusCode: e.Status == System.Net.HttpStatusCode.Unauthorized ? 409 : 502); }
            catch (HttpRequestException) { return Results.Json(new Melding("TMDB zoeken is niet beschikbaar."), ServerJson.Default.Melding, statusCode: 502); }
            catch (ArgumentException) { return Results.BadRequest(new Melding("Ongeldige zoeksoort.")); }
        });
        app.MapGet("/api/kern/tmdb/imdb/{imdbId}", async (string imdbId, HttpRequest req, PluginBeheer beheer,
            InstellingenOpslag settings, ReelStreamer.Core.Metadata.Tmdb tmdb, CancellationToken ct) =>
        {
            if (KernPlugin(req, beheer) is null) return Results.Unauthorized();
            if (!settings.LeesInstellingen().MetadataOfStandaard.Aan || !tmdb.Ingesteld) return Results.NoContent();
            try
            {
                var info = await tmdb.ZoekOpImdbAsync(imdbId, ct);
                return info is null ? Results.NoContent() : Results.Json(info, ServerJson.Default.FilmInfo);
            }
            catch (Exception e) when (e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException)
            {
                return Results.Json(new Melding("TMDB is niet bereikbaar."), ServerJson.Default.Melding, statusCode: 502);
            }
        });
        app.MapGet("/api/kern/tmdb/{soort}/{id:long}", async (string soort,long id,HttpRequest req,PluginBeheer beheer,InstellingenOpslag settings,
            ReelStreamer.Core.Metadata.Tmdb tmdb,MdbListRatings ratings,CancellationToken ct) =>
        {
            if(KernPlugin(req,beheer) is null)return Results.Unauthorized();
            if(soort is not("film" or "serie")||id<=0)return Results.BadRequest(new Melding("Ongeldig TMDB-id of soort."));
            if(!settings.LeesInstellingen().MetadataOfStandaard.Aan||!tmdb.Ingesteld)return Results.Conflict(new Melding("Zet Extra metadata aan en vul een TMDB-sleutel in."));
            try
            {
                var info=await tmdb.TitelAsync(soort,id,ct);
                if(info is null)return Results.NotFound(new Melding("Titel niet gevonden."));
                var cijfer=await ratings.LeesAsync(soort,id,ct);
                return Results.Json(info with { Cijfers=cijfer },ServerJson.Default.TmdbTitelGegevens);
            }
            catch(ReelStreamer.Core.Metadata.TmdbFout e) when(e.Status==HttpStatusCode.NotFound){return Results.NotFound(new Melding("Titel niet gevonden."));}
            catch(ReelStreamer.Core.Metadata.TmdbFout e) when(e.Status==HttpStatusCode.Unauthorized){return Results.Conflict(new Melding("TMDB-sleutel ontbreekt of is ongeldig."));}
            catch(Exception e) when(e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException or TaskCanceledException && !ct.IsCancellationRequested)
            { return Results.Json(new Melding("TMDB is niet bereikbaar."),ServerJson.Default.Melding,statusCode:502); }
        });
        app.MapGet("/api/kern/tmdb/bioscoop", async (long? tmdb,HttpRequest req,PluginBeheer beheer,InstellingenOpslag settings,ReelStreamer.Core.Metadata.Tmdb metadata,CancellationToken ct) =>
        {
            if(KernPlugin(req,beheer) is null)return Results.Unauthorized();
            if(tmdb is <=0)return Results.BadRequest(new Melding("Ongeldig TMDB-id."));
            if(!settings.LeesInstellingen().MetadataOfStandaard.Aan||!metadata.Ingesteld)return Results.Conflict(new Melding("TMDB is niet ingesteld."));
            try{return Results.Json(await metadata.BioscoopTrailersAsync(tmdb,ct),ServerJson.Default.IReadOnlyListBioscoopTrailer);}
            catch(Exception e) when(e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException or TaskCanceledException)
            {return Results.Json(new Melding("Bioscooptrailers zijn niet beschikbaar."),ServerJson.Default.Melding,statusCode:502);}
        });
        app.MapGet("/api/kern/spots/beste", (HttpRequest req, PluginBeheer beheer, SpotIndex index, string? groep, InstellingenOpslag instellingen, GebruikersOpslag users) =>
            KernPlugin(req, beheer) is null ? Results.Unauthorized() : string.IsNullOrEmpty(groep) ? Results.BadRequest() : ReleaseKeuze.Kies(index.Zoek(new SpotZoekVraag(Groep: groep, PerPagina: 200)).Spots, ReleaseVoorkeurRoutes.Van(null, users, instellingen)) is { } beste ? Results.Ok(beste) : Results.NotFound());
        app.MapGet("/api/kern/spots/{messageId}", async (string messageId, HttpRequest req, PluginBeheer beheer, Verbindingen verbindingen, SpotVoorlader voorlader, CancellationToken ct) =>
            KernPlugin(req, beheer) is null ? Results.Unauthorized() : !verbindingen.Ingesteld ? Results.StatusCode(503) : await voorlader.DetailAsync(messageId, ct) is { } detail ? Results.Ok(detail) : Results.NotFound());
        app.MapGet("/api/kern/spots/{messageId}/metadata", async (string messageId, HttpRequest req, PluginBeheer beheer, SpotIndex index, InstellingenOpslag settings, ReelStreamer.Core.Metadata.Tmdb tmdb, CancellationToken ct) =>
        {
            if (KernPlugin(req, beheer) is null) return Results.Unauthorized();
            if (!settings.LeesInstellingen().MetadataOfStandaard.Aan || !tmdb.Ingesteld) return Results.StatusCode(503);
            if (index.TitelVan(messageId) is not { Categorie: 0 } spot) return Results.NotFound();
            try { return Results.Json(await tmdb.ZoekAsync(spot.Titel, ct), ServerJson.Default.FilmInfo); }
            catch (Exception e) when (e is ReelStreamer.Core.Metadata.TmdbFout or HttpRequestException or TaskCanceledException) { return Results.Json(new Melding("Metadata niet beschikbaar."), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapPost("/api/kern/spots/{messageId}/nzb", async (string messageId, HttpRequest req, PluginBeheer beheer, Verbindingen verbindingen, NzbOpslag nzbs, SpotVoorlader voorlader, SpotIndex index, CancellationToken ct) =>
        {
            if (KernPlugin(req, beheer) is null) return Results.Unauthorized();
            if (!verbindingen.Ingesteld) return Results.StatusCode(503);
            try { var (u, id, n) = await SpotNzb.HaalAsync(voorlader, verbindingen.Sync, nzbs, index, messageId, ct); return u == SpotNzbUitslag.Ok ? Results.Ok(new KernNzb(id!, NzbOpslag.KiesVideo(n!)?.Bestandsnaam ?? n!.Bestanden.First().Bestandsnaam)) : Results.NotFound(); }
            catch (Exception e) when (e is NntpFout or ArtikelNietGevonden or InvalidDataException or NzbFout) { return Results.NotFound(); }
        });
        app.MapGet("/api/kern/nzb/{id}/bestand", (string id, HttpRequest req, PluginBeheer beheer, NzbOpslag nzbs) => KernPlugin(req, beheer) is null ? Results.Unauthorized() : nzbs.LeesBytes(id) is { } bytes ? Results.File(bytes, "application/x-nzb", id + ".nzb") : Results.NotFound());
        app.MapGet("/api/kern/nzb/{id}/inhoud", async (string id,HttpRequest req,PluginBeheer beheer,NzbOpslag nzbs,Verbindingen verbindingen,StreamSessies sessies,SpotVoorlader spots,BekendeWachtwoorden bekend,CancellationToken ct) =>
        {
            if(KernPlugin(req,beheer) is null)return Results.Unauthorized();
            if(nzbs.Lees(id) is not { } nzb)return Results.NotFound();
            if(!verbindingen.Ingesteld)return Results.StatusCode(503);
            try{return Results.Ok(new ArchiefInhoud(await sessies.InhoudAsync(nzb,null,ct,spots.WachtwoordTekst(id),bekend.Voor(id),bekend.Max)));}
            catch(Exception e) when(e is GeenVideo or NotSupportedException or RarWachtwoordNodig){return Results.Conflict(new Melding(e.Message));}
            catch(Exception e) when(e is NntpFout or IOException or InvalidDataException){return Results.Json(new Melding("Archiefinhoud kon niet worden gelezen."),ServerJson.Default.Melding,statusCode:502);}
        });
        app.MapPost("/api/kern/nzb/{id}/streamadres", (string id, HttpRequest req, PluginBeheer beheer, PluginInstellingen pluginInstellingen, NzbOpslag nzbs, GebruikersOpslag users, InstellingenOpslag settings) =>
        {
            if (KernPlugin(req, beheer) is not { } plugin) return Results.Unauthorized();
            if (nzbs.Lees(id) is null) return Results.NotFound();
            var beheerder = users.LijstGebruikers().FirstOrDefault(u => u.Rol == "beheerder");
            var sleutel = users.AccountsAan && beheerder is not null ? users.NieuweApiSleutel(beheerder.Id, plugin.Naam, $"bibliotheek:{id}:plugin:{plugin.Id}").Sleutel : null;
            var pluginWaarden=pluginInstellingen.VoorPlugin(plugin);
            var root=pluginWaarden.TryGetValue("serverAdres",out var serverAdres)&&serverAdres.ValueKind==JsonValueKind.String?serverAdres.GetString()?.TrimEnd('/'):
                settings.LeesInstellingen().BibliotheekOfStandaard.BasisUrl?.TrimEnd('/') ?? $"{req.Scheme}://{req.Host}";
            var basis = root + $"/api/stream/{Uri.EscapeDataString(id)}";
            return Results.Ok(new KernStreamAdres(sleutel is null ? basis : basis + "?sleutel=" + Uri.EscapeDataString(sleutel)));
        });
        app.MapDelete("/api/kern/nzb/{id}/streamadres", (string id, HttpRequest req, PluginBeheer beheer, GebruikersOpslag users) =>
        {
            if (KernPlugin(req, beheer) is not { } plugin) return Results.Unauthorized();
            var admin = users.LijstGebruikers().FirstOrDefault(u => u.Rol == "beheerder");
            if (admin is not null) users.TrekPluginBibliotheekSleutelIn(admin.Id,id,plugin.Id);
            return Results.NoContent();
        });
        // Plugins kunnen een eigen download starten en alleen de bestanden van die NZB zien.
        app.MapPost("/api/kern/download/{id}",(string id,bool? alles,HttpRequest req,PluginBeheer beheer,NzbOpslag nzbs,Verbindingen verbindingen,DownloadBeheer downloads,SpotVoorlader spots,BekendeWachtwoorden bekend,CancellationToken ct)=>
        {
            if(KernPlugin(req,beheer) is null)return Results.Unauthorized();
            if(nzbs.Lees(id) is not { } nzb)return Results.NotFound();
            if(!verbindingen.Ingesteld)return Results.StatusCode(503);
            var status=downloads.Start(id,nzb,WachtwoordKandidaten.MaakTot(bekend.Max,[StreamSessies.WachtwoordUit(nzb),..bekend.Voor(id)]),alles==true);
            return Results.Json(status,ServerJson.Default.DownloadStatus,statusCode:202);
        });
        app.MapGet("/api/kern/download/{id}",(string id,HttpRequest req,PluginBeheer beheer,DownloadBeheer downloads)=>KernPlugin(req,beheer) is null?Results.Unauthorized():NzbOpslag.GeldigId(id)&&downloads.Status(id) is { } status?Results.Json(status,ServerJson.Default.DownloadStatus):Results.NotFound());
        app.MapGet("/api/kern/download/{id}/bestanden",(string id,HttpRequest req,PluginBeheer beheer,DownloadBeheer downloads)=>KernPlugin(req,beheer) is null?Results.Unauthorized():NzbOpslag.GeldigId(id)?Results.Json(downloads.Bestanden(id),ServerJson.Default.ListDownloadBestand):Results.NotFound());
        app.MapGet("/api/kern/download/{id}/bestand/{nr:int}",(string id,int nr,HttpRequest req,PluginBeheer beheer,DownloadBeheer downloads)=>
        {
            if(KernPlugin(req,beheer) is null)return Results.Unauthorized();
            if(!NzbOpslag.GeldigId(id)||downloads.BestandPad(id,nr) is not { } pad)return Results.NotFound();
            return Results.File(pad,"application/octet-stream",Path.GetFileName(pad),enableRangeProcessing:true);
        });
    }
}
