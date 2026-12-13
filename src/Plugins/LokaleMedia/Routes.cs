using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using NZBstreamer.PluginSdk;

namespace NZBstreamer.Plugins.LokaleMedia;

public static class Routes
{
    private static readonly string[] Soorten = ["films", "series", "muziek"];

    public static void MapMedia(this WebApplication app, Kern kern, Verplaatsing verplaatsing)
    {
        IResult Pagina(string naam, string type) => Results.File(Path.Combine(AppContext.BaseDirectory, naam), type);
        app.MapGet("/beschikbaar", () => Results.Ok());
        app.MapGet("/", () => Pagina("pagina.html", "text/html; charset=utf-8"));
        app.MapGet("/pagina.js", () => Pagina("pagina.js", "text/javascript; charset=utf-8"));
        app.MapGet("/status", () => Results.Json(verplaatsing.Stand, PluginJson.Default.Voortgang));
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
            var regel = Regels.Alle(s => Tekst(instellingen, s)).FirstOrDefault(r => r.Naam == o.Soort);
            if (regel is null && !Soorten.Contains(o.Soort)) return Melding("Onbekende soort.", 400);
            var hoofdmap = regel?.Map ?? Tekst(instellingen, o.Soort);
            // Een eigen map mag nog niet bestaan; de vaste mappen wel (een typefout maakt anders een nieuwe).
            if (string.IsNullOrWhiteSpace(hoofdmap) || regel is null && !Directory.Exists(hoofdmap)) return Melding($"De map voor {o.Soort} bestaat niet op de server.", 400);
            var doelmap = regel is not null && o.Map.Trim().Length == 0 ? Path.GetFullPath(hoofdmap) : Verplaatser.Doelmap(hoofdmap, o.Map);
            if (doelmap is null) return Melding("Deze mapnaam mag niet.", 400);
            if ((await Downloads.LeesAsync(kern, ct)).FirstOrDefault(d => d.Id == o.Id) is not { } download) return Melding("Download niet gevonden.", 404);
            var stappen = Plan.Maak(download, doelmap, regel is not null);
            if (stappen.Count == 0) return Melding("Geen bestanden die bij deze soort horen.", 400);
            if (Verplaatser.Controleer(stappen) is { } fout) return Melding(fout, 409);
            return verplaatsing.Start(download, stappen, doelmap) ? Melding("Gestart.", 202) : Melding("Er wordt al iets verplaatst.", 409);
        });
    }

    private static string? Tekst(Dictionary<string, JsonElement> instellingen, string sleutel)
        => instellingen.TryGetValue(sleutel, out var w) && w.ValueKind == JsonValueKind.String ? w.GetString() : null;

    private static Keuze Keuze(Download d, List<Regel> regels)
    {
        var namen = d.Bestanden.Select(b => b.Naam).ToList();
        var (soort, map) = Voorstel.Maak(d.Titel, namen);
        var regel = Regels.Passend(regels, d.Titel, namen) ?? (namen.Any(Voorstel.IsMedia) ? null : regels.FirstOrDefault());
        return new(d.Id, d.Titel, regel?.Naam ?? soort, map, d.Bestanden.Sum(b => b.Grootte), namen);
    }

    private static IResult Melding(string tekst, int status) => Results.Json(new Antwoord(tekst), PluginJson.Default.Antwoord, statusCode: status);
}
