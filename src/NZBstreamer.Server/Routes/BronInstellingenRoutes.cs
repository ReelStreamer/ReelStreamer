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

internal static class BronInstellingenRoutes
{
    public static void MapBronInstellingenRoutes(this WebApplication app, string data)
    {
        app.MapGet("/api/instellingen/release", (InstellingenOpslag opslag) => opslag.LeesInstellingen().ReleaseOfStandaard);
        app.MapPut("/api/instellingen/release", (ReleaseVoorkeur r, InstellingenOpslag opslag) =>
        {
            var fouten = new Dictionary<string, string>();
            if (r.MaxResolutie is not (480 or 576 or 720 or 1080 or 2160)) fouten["maxResolutie"] = "Kies 480, 576, 720, 1080 of 2160.";
            if (r.Codec is not (null or "H.264" or "H.265" or "AV1")) fouten["codec"] = "Kies H.264, H.265, AV1 of geen voorkeur.";
            if (r.MaxGrootteGb is < 1 or > 1000) fouten["maxGrootteGb"] = "Kies 1 tot 1000 GB, of leeg voor geen grens.";
            if (fouten.Count > 0) return Results.BadRequest(new Fouten(fouten));
            opslag.Bewaar(opslag.LeesInstellingen() with { Release = r }, opslag.LeesGeheimen());
            return Results.NoContent();
        });
        // Centrale blacklist: adres instellen (leeg = uit, lijst gewist) en nu bijwerken.
        BlacklistDto Blacklist(InstellingenOpslag opslag, SpotIndex index)
        {
            var (aantal, _, wanneer) = index.Zwartelijst();
            return new(opslag.LeesInstellingen().BlacklistUrl, aantal, wanneer);
        }
        app.MapGet("/api/instellingen/blacklist", (InstellingenOpslag opslag, SpotIndex index) => Blacklist(opslag, index));
        app.MapPut("/api/instellingen/blacklist", async (BlacklistWijziging w, InstellingenOpslag opslag, SpotIndex index, CancellationToken ct) =>
        {
            var url = w.Url?.Trim() ?? "";
            if (url.Length > 0 && (url.Length > 500 || !CentraleBlacklist.GeldigAdres(url))) return Results.BadRequest(new Fouten(new() { ["url"] = "Vul een geldig http(s)-adres in." }));
            var i = opslag.LeesInstellingen();
            if (url != i.BlacklistUrl) await index.ZetZwartelijstAsync([], "", ct);          // andere (of geen) bron: oude lijst weg
            opslag.Bewaar(i with { BlacklistUrl = url }, opslag.LeesGeheimen());
            return Results.Ok(Blacklist(opslag, index));
        });
        app.MapPost("/api/instellingen/blacklist/bijwerken", async (InstellingenOpslag opslag, SpotIndex index, CentraleBlacklist lijst, CancellationToken ct) =>
        {
            var url = opslag.LeesInstellingen().BlacklistUrl;
            if (url.Length == 0) return Results.Json(new Melding("Stel eerst een adres in."), ServerJson.Default.Melding, statusCode: 409);
            try { await lijst.BijwerkenAsync(url, ct); return Results.Ok(Blacklist(opslag, index)); }
            catch (BlacklistFout e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 502); }
        });
        app.MapGet("/api/instellingen/sabnzbd", (InstellingenOpslag opslag) =>
        {
            var i = opslag.LeesInstellingen().SabnzbdOfStandaard;
            var g = opslag.LeesGeheimen();
            return Results.Json(new SabnzbdDto(i.Url, !string.IsNullOrWhiteSpace(g.SabnzbdApiSleutel), i.Aan), ServerJson.Default.SabnzbdDto);
        });
        app.MapGet("/api/instellingen/downloadmap", (InstellingenOpslag opslag, DownloadBeheer downloads) =>
        {
            var pad = opslag.LeesInstellingen().DownloadMap;
            if (pad is null) Directory.CreateDirectory(downloads.DownloadMapPad);
            return Results.Json(new DownloadMapDto(pad ?? downloads.DownloadMapPad, pad is not null, Path.Combine(data, "download")), ServerJson.Default.DownloadMapDto);
        });
        app.MapGet("/api/instellingen/updates", (InstellingenOpslag opslag, ServerUpdateBeheer updates) =>
            Results.Json(new ServerUpdatesDto(opslag.LeesInstellingen().ServerUpdatesOfStandaard.Automatisch, updates.Status), ServerJson.Default.ServerUpdatesDto));
        app.MapPut("/api/instellingen/updates", (ServerUpdatesWijziging w, InstellingenOpslag opslag) =>
        {
            var instellingen = opslag.LeesInstellingen();
            opslag.Bewaar(instellingen with { ServerUpdates = new ServerUpdateInstellingen(w.Automatisch) }, opslag.LeesGeheimen());
            return Results.NoContent();
        });
        app.MapPost("/api/instellingen/updates/controleren", async (ServerUpdateBeheer updates, CancellationToken ct) =>
            Results.Json(await updates.ControleerAsync(ct), ServerJson.Default.ServerUpdateStatus));
        app.MapPost("/api/instellingen/updates/installeren", (ServerUpdateWorker updates) => updates.StartHandmatigeUpdate()
            ? Results.NoContent()
            : Results.Conflict(new Melding("Er wordt al een serverupdate uitgevoerd.")));
        app.MapGet("/api/instellingen/mappen", (string? pad) =>
        {
            try
            {
                if (string.IsNullOrWhiteSpace(pad))
                {
                    var roots = OperatingSystem.IsWindows()
                        ? DriveInfo.GetDrives().Where(d => d.IsReady).Select(d => d.RootDirectory.FullName).Order(StringComparer.OrdinalIgnoreCase).ToArray()
                        : [Path.GetPathRoot(AppContext.BaseDirectory) ?? Path.DirectorySeparatorChar.ToString()];
                    return Results.Json(new ServerMappenDto(null, null, roots), ServerJson.Default.ServerMappenDto);
                }
                var huidig = Path.GetFullPath(pad);
                if (!Directory.Exists(huidig)) return Results.NotFound(new Melding("Deze map bestaat niet of is niet bereikbaar op de server."));
                var parent = Directory.GetParent(huidig.TrimEnd(Path.DirectorySeparatorChar, Path.AltDirectorySeparatorChar))?.FullName;
                var mappen = Directory.EnumerateDirectories(huidig)
                    .Select(p => new DirectoryInfo(p))
                    .Where(d => (d.Attributes & FileAttributes.ReparsePoint) == 0)
                    .Select(d => d.FullName).Order(StringComparer.OrdinalIgnoreCase).Take(500).ToArray();
                return Results.Json(new ServerMappenDto(huidig, parent, mappen), ServerJson.Default.ServerMappenDto);
            }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException or ArgumentException or NotSupportedException)
            { return Results.BadRequest(new Melding("De server kan deze map niet lezen.")); }
        });
        app.MapPut("/api/instellingen/downloadmap", (DownloadMapWijziging w, InstellingenOpslag opslag, DownloadBeheer downloads) =>
        {
            var huidig = opslag.LeesInstellingen();
            string? pad = w.Wissen ? null : string.IsNullOrWhiteSpace(w.Map) ? huidig.DownloadMap : null;
            if (!string.IsNullOrWhiteSpace(w.Map))
            {
                try { pad = Path.GetFullPath(w.Map.Trim()); }
                catch (Exception e) when (e is ArgumentException or IOException or NotSupportedException or PathTooLongException)
                { return Results.Json(new Melding("De downloadmap is ongeldig."), ServerJson.Default.Melding, statusCode: 400); }
                if (pad.Length > 2048) return Results.Json(new Melding("Het pad van de downloadmap is te lang."), ServerJson.Default.Melding, statusCode: 400);
            }
            try
            {
                if (pad is not null)
                {
                    Directory.CreateDirectory(pad);
                    var proef = Path.Combine(pad, $".nzbstreamer-schrijfproef-{Guid.NewGuid():N}");
                    try
                    {
                        using var bestand = new FileStream(proef, FileMode.CreateNew, FileAccess.Write, FileShare.None, 1, FileOptions.WriteThrough);
                        bestand.WriteByte(0);
                        bestand.Flush(flushToDisk: true);
                    }
                    finally { if (File.Exists(proef)) File.Delete(proef); }
                }
                downloads.ZetDownloadMap(pad);
            }
            catch (InvalidOperationException e) { return Results.Json(new Melding(e.Message), ServerJson.Default.Melding, statusCode: 409); }
            catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return Results.Json(new Melding("NZBstreamer kan niet naar de gekozen downloadmap schrijven."), ServerJson.Default.Melding, statusCode: 400); }
            opslag.Bewaar(huidig with { DownloadMap = pad }, opslag.LeesGeheimen());
            return Results.Json(new DownloadMapDto(pad ?? downloads.DownloadMapPad, pad is not null, Path.Combine(data, "download")), ServerJson.Default.DownloadMapDto);
        });
        app.MapPut("/api/instellingen/sabnzbd", (SabnzbdWijziging w, InstellingenOpslag opslag) =>
        {
            var url = w.Url?.Trim().TrimEnd('/') ?? "";
            if (url.Length > 0 && (!Uri.TryCreate(url, UriKind.Absolute, out var u) || u.Scheme is not ("http" or "https") || !string.IsNullOrEmpty(u.UserInfo) || !string.IsNullOrEmpty(u.Query) || !string.IsNullOrEmpty(u.Fragment)))
                return Results.Json(new Fouten(new() { ["url"] = "Vul een geldig http(s)-adres in zonder gebruikersnaam of wachtwoord." }), ServerJson.Default.Fouten, statusCode: 400);
            if (w.ApiSleutel is { Length: > 1000 }) return Results.Json(new Fouten(new() { ["apiSleutel"] = "API-sleutel is te lang." }), ServerJson.Default.Fouten, statusCode: 400);
            var i = opslag.LeesInstellingen();
            var g = opslag.LeesGeheimen();
            // Ander adres: de oude sleutel niet meesturen naar een andere server.
            var zelfdeAdres = string.Equals(url, i.SabnzbdOfStandaard.Url, StringComparison.OrdinalIgnoreCase);
            var sleutel = w.SleutelWissen ? null : !string.IsNullOrWhiteSpace(w.ApiSleutel) ? w.ApiSleutel.Trim() : zelfdeAdres ? g.SabnzbdApiSleutel : null;
            var aan = w.Aan ?? i.SabnzbdOfStandaard.Aan;
            opslag.Bewaar(i with { Sabnzbd = new SabnzbdInstellingen(url, aan) }, g with { SabnzbdApiSleutel = sleutel });
            return Results.Json(new SabnzbdDto(url, !string.IsNullOrWhiteSpace(sleutel), aan), ServerJson.Default.SabnzbdDto);
        });
        app.MapPost("/api/instellingen/sabnzbd/test", async (SabnzbdWijziging? w, InstellingenOpslag opslag, CancellationToken ct) =>
        {
            var i = opslag.LeesInstellingen().SabnzbdOfStandaard;
            var url = w?.Url?.Trim().TrimEnd('/') ?? i.Url;
            var geheimen = opslag.LeesGeheimen();
            var sleutel = !string.IsNullOrWhiteSpace(w?.ApiSleutel) ? w.ApiSleutel.Trim()
                : string.Equals(url, i.Url, StringComparison.OrdinalIgnoreCase) ? geheimen.SabnzbdApiSleutel : null;
            if (!new SabnzbdInstellingen(url).Ingesteld || string.IsNullOrWhiteSpace(sleutel)) return Results.Json(new Melding("Vul een geldig SABnzbd-adres en de API-sleutel in."), ServerJson.Default.Melding, statusCode: 400);
            try { var q = await SabnzbdApi.WachtrijAsync(url, sleutel, ct); return Results.Ok(new TestUitslag(true, null, $"Verbonden met SABnzbd ({q.Items.Count} taken in de wachtrij)", 0)); }
            catch (SabnzbdFout e) { return Results.Json(new TestUitslag(false, null, e.Message, 0), ServerJson.Default.TestUitslag, statusCode: 502); }
        });
        app.MapGet("/api/spots/beste", (string groep, SpotIndex index, InstellingenOpslag opslag) =>
            ReleaseKeuze.Kies(index.Zoek(new SpotZoekVraag(Groep: groep, PerPagina: 200)).Spots, opslag.LeesInstellingen().ReleaseOfStandaard) is { } s
                ? Results.Ok(s)
                : Results.Json(new Melding("Geen versie past binnen je voorkeuren (resolutie of grootte)."), ServerJson.Default.Melding, statusCode: 404));
    }
}
