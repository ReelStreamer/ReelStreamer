using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using NZBstreamer.PluginSdk;

namespace NZBstreamer.Plugins.LokaleMedia;

public static class Routes
{
    public static void MapMedia(this WebApplication app, Kern kern, Verplaatsing verplaatsing)
    {
        IResult Pagina(string naam, string type) => Results.File(Path.Combine(AppContext.BaseDirectory, naam), type);
        app.MapGet("/beschikbaar", () => Results.Ok());
        app.MapGet("/", () => Pagina("pagina.html", "text/html; charset=utf-8"));
        app.MapGet("/pagina.js", () => Pagina("pagina.js", "text/javascript; charset=utf-8"));
        var wacht = new MapWacht();
        var naarMedia = new NaarMedia(kern, verplaatsing, wacht);
        _ = Task.Run(async () =>
        {
            while (!app.Lifetime.ApplicationStopping.IsCancellationRequested)
            {
                try
                {
                    var instellingen = await kern.InstellingenAsync();
                    var mappen = new[] { "films", "series", "muziek" }.Select(s => Tekst(instellingen, s) ?? "")
                        .Concat(Regels.Alle(s => Tekst(instellingen, s)).Select(r => r.Map));
                    await wacht.ControleerAsync(mappen.Where(m => m.Length > 0));
                }
                catch (Exception e) when (e is HttpRequestException or InvalidOperationException or TaskCanceledException) { }   // volgende ronde opnieuw
                await Task.Delay(MapWacht.Periode);
            }
        });
        app.MapGet("/mappen", () => Results.Json(wacht.Standen.ToList(), PluginJson.Default.ListMapStand));
        app.MapActie("naar-media", naarMedia.StartAsync);
        app.MapGet("/status", () => Results.Json(naarMedia.Stand, PluginJson.Default.Voortgang));
        var index = new MediaIndex(TimeSpan.FromMinutes(5));
        app.MapGet("/bestanden", async (bool? opnieuw, CancellationToken ct) =>
        {
            var instellingen = await kern.InstellingenAsync(ct);
            var vast = new[] { ("films", "Films"), ("series", "Series"), ("muziek", "Muziek") }
                .Select(s => new Regel(s.Item2, Tekst(instellingen, s.Item1) ?? "")).Where(m => m.Map.Length > 0);
            var mappen = vast.Concat(Regels.Alle(s => Tekst(instellingen, s))).ToList();
            return Results.Json(await index.LeesAsync(mappen, opnieuw == true, ct), PluginJson.Default.ListMapInhoud);
        });
        app.MapGet("/downloads", async (CancellationToken ct) =>
        {
            var instellingen = await kern.InstellingenAsync(ct);
            var regels = Regels.Alle(s => Tekst(instellingen, s));
            var lijst = (await Downloads.LeesAsync(kern, ct)).Select(d => Keuze(d, regels)).ToList();
            return Results.Json(new Overzicht(regels, lijst), PluginJson.Default.Overzicht);
        });
        app.MapPost("/verplaats", async (HttpRequest req, CancellationToken ct) =>
        {
            // Alleen JSON: een formulier op een andere site kan dit dan niet versturen.
            if (!req.HasJsonContentType()) return Melding("Ongeldige aanvraag.", 400);
            Opdracht? o;
            try { o = await req.ReadFromJsonAsync(PluginJson.Default.Opdracht, ct); }
            catch (JsonException) { o = null; }
            if (o?.Soort is null || o.Map is null) return Melding("Ongeldige aanvraag.", 400);
            var instellingen = await kern.InstellingenAsync(ct);
            var (hoofdmap, eigen, fout) = Mappen.Zoek(instellingen, o.Soort);
            if (fout is not null) return Melding(fout, 400);
            if (wacht.Slaapt(hoofdmap) is { } slaapt) return Melding($"De map voor {o.Soort} is in slaapstand: {slaapt}", 409);
            var doelmap = eigen && o.Map.Trim().Length == 0 ? Path.GetFullPath(hoofdmap) : Verplaatser.Doelmap(hoofdmap, o.Map);
            if (doelmap is null) return Melding("Deze mapnaam mag niet.", 400);
            if ((await Downloads.LeesAsync(kern, ct)).FirstOrDefault(d => d.Id == o.Id) is not { } download) return Melding("Download niet gevonden.", 404);
            var stappen = Plan.Maak(download, doelmap, eigen);
            if (stappen.Count == 0) return Melding("Geen bestanden die bij deze soort horen.", 400);
            if (Verplaatser.Controleer(stappen) is { } dubbel) return Melding(dubbel, 409);
            return verplaatsing.Start(download, stappen, doelmap) ? Melding("Gestart.", 202) : Melding("Er wordt al iets verplaatst.", 409);
        });
    }

    private static string? Tekst(Dictionary<string, JsonElement> instellingen, string sleutel) => Mappen.Tekst(instellingen, sleutel);

    private static Keuze Keuze(Download d, List<Regel> regels)
    {
        var namen = d.Bestanden.Select(b => b.Naam).ToList();
        var (soort, map) = Voorstel.Maak(d.Titel, namen);
        var regel = Regels.Passend(regels, d.Titel, namen) ?? (namen.Any(Voorstel.IsMedia) ? null : regels.FirstOrDefault());
        return new(d.Id, d.Titel, regel?.Naam ?? soort, map, d.Bestanden.Sum(b => b.Grootte), namen);
    }

    private static IResult Melding(string tekst, int status) => Results.Json(new Antwoord(tekst), PluginJson.Default.Antwoord, statusCode: status);
}
