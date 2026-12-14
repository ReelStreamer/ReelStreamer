using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Http.Features;
using ReelStreamer.PluginSdk;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>Controleert de aanvraag en start de publicatie op de achtergrond.</summary>
public static class PubliceerRoute
{
    public static void MapPubliceren(this WebApplication app, Kern kern, Publicatie publicatie)
    {
        app.MapGet("/status/{id}", (string id) => publicatie.Status(id) is { } s
            ? Results.Json(s, PluginJson.Default.TaakStatus) : Results.NotFound());
        app.MapPost("/publiceren", async (HttpRequest req) =>
        {
            var ctx = req.HttpContext;
            if (ctx.Features.Get<IHttpMaxRequestBodySizeFeature>() is { IsReadOnly: false } grens) grens.MaxRequestBodySize = null;
            if (!publicatie.Reserveer()) return Melding("Er wordt al een spot geplaatst.", 409);
            var werk = Path.Combine(kern.DataMap, "werk", Guid.NewGuid().ToString("N"));
            var gestart = false;
            try
            {
                Directory.CreateDirectory(werk);
                var (opdracht, fout) = await LeesAsync(ctx.Request, werk, kern, ctx.RequestAborted);
                if (opdracht is null) return Melding(fout, 400);
                gestart = true;
                return Results.Json(new Gestart(publicatie.Start(opdracht)), PluginJson.Default.Gestart, statusCode: 202);
            }
            catch (IOException) { return Melding("De bestanden konden niet worden ontvangen (schijf vol of dubbele namen?).", 500); }
            finally
            {
                if (!gestart)
                {
                    publicatie.GeefVrij();
                    if (Directory.Exists(werk)) Directory.Delete(werk, true);
                }
            }
        });
    }

    public static IResult Melding(string tekst, int status) => Results.Json(new Antwoord(tekst), PluginJson.Default.Antwoord, statusCode: status);

    private static async Task<(Opdracht?, string)> LeesAsync(HttpRequest req, string werk, Kern kern, CancellationToken ct)
    {
        if (await Ontvangst.LeesAsync(req, werk, ct) is not { } f) return (null, "Ongeldige aanvraag.");
        if (f.Tekst("bevestig") != "ja") return (null, "Bevestig eerst dat je wilt publiceren.");
        var spot = new SpotInvoer(int.TryParse(f.Tekst("categorie"), out var c) ? c : 0,
            f.Velden.GetValueOrDefault("sub") ?? [], f.Tekst("titel"), f.Tekst("afzender"), f.Tekst("tag"), f.Tekst("omschrijving"), f.Tekst("website"));
        if (spot.Controleer() is { } fout) return (null, fout);

        byte[]? nzb = null;
        if (f.Nzb is not null == f.Bestanden.Count > 0) return (null, "Kies bestanden om te uploaden óf een bestaande NZB.");
        if (f.Nzb is not null)
        {
            nzb = f.Nzb.Length <= 16 * 1024 * 1024 ? await File.ReadAllBytesAsync(f.Nzb.FullName, ct) : [];
            if (SpotInvoer.NzbGrootte(nzb) is null) return (null, "Dit is geen bruikbare NZB.");
        }
        else if (f.Bestanden.Any(b => b.Length == 0)) return (null, "Een gekozen bestand is leeg.");
        var par2 = 0;
        if (nzb is null && (!int.TryParse(f.Tekst("par2"), out par2) || par2 is < 0 or > 100)) return (null, "Kies 0 tot 100% herstelbestanden.");

        SpotAfbeelding? afbeelding = null;
        if (f.Afbeelding is not null)
        {
            if (f.Afbeelding.Length <= SpotAfbeelding.MaxBytes) afbeelding = SpotAfbeelding.Lees(await File.ReadAllBytesAsync(f.Afbeelding.FullName, ct));
            if (afbeelding is null) return (null, "Kies een PNG- of JPEG-afbeelding van maximaal 900 kB.");
        }

        var i = await kern.InstellingenAsync(ct);
        string Tekst(string n) => i.TryGetValue(n, out var v) && v.ValueKind == JsonValueKind.String ? v.GetString() ?? "" : "";
        var poort = i.TryGetValue("poort", out var p) && p.ValueKind == JsonValueKind.Number ? p.GetInt32() : 563;
        var server = new PlaatsServer(Tekst("host").Trim(), poort, Tekst("gebruiker"), Tekst("wachtwoord"));
        if (server.Host.Length == 0) return (null, "Stel eerst de nieuwsserver in bij de plugininstellingen.");

        // Onbereikbare kern: liever niet uploaden dan de ingestelde limiet negeren.
        var limiet = await kern.GetAsync("snelheid", ct);
        var maxUpload = limiet.ValueKind == JsonValueKind.Object && limiet.TryGetProperty("maxUpload", out var m) ? m.GetDouble() : 0;
        return (new(spot, server, f.Bestanden, nzb, afbeelding, par2, werk, maxUpload,
            nzb is null && f.Tekst("inpakken") != "nee" && !Inpakker.AlIngepakt(f.Bestanden)), "");
    }
}
