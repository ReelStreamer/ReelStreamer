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

internal static class ExportRoutes
{
    public static void MapExportRoutes(this WebApplication app, string data)
    {
        // Versleutelde export/import van alle plugininstellingen (5.12); wachtwoord alleen in de body, nooit gelogd.
        app.MapPost("/api/plugins/export", (PluginWachtwoord v, PluginInstellingen opslag) =>
            v.Wachtwoord is not { Length: >= 8 } ? Results.BadRequest(new Melding("Kies een wachtwoord van minstens 8 tekens."))
            : Results.File(opslag.Exporteer(v.Wachtwoord), "application/octet-stream", "reelstreamer-plugins.nzbsp"));
        app.MapPost("/api/plugins/import", (PluginImport v, PluginInstellingen opslag) =>
        {
            byte[] bestand;
            try { bestand = Convert.FromBase64String(v.Bestand ?? ""); } catch (FormatException) { return Results.BadRequest(new Melding("Het bestand is niet goed meegestuurd.")); }
            try { return Results.Ok(opslag.Importeer(bestand, v.Wachtwoord ?? "")); }
            catch (PluginPakketFout e) { return Results.BadRequest(new Melding(e.Message)); }
        });
        // Alle instellingen in één versleuteld bestand; wachtwoord alleen in de body.
        app.MapPost("/api/instellingen/export", (PluginWachtwoord v, VolledigeExport export, GebruikersOpslag users) =>
            v.Wachtwoord is not { Length: >= 8 } ? Results.BadRequest(new Melding("Kies een wachtwoord van minstens 8 tekens."))
            : Results.File(export.Exporteer(v.Wachtwoord, users.ExporteerAccounts()), "application/octet-stream", "reelstreamer-instellingen.nzbs"));
        app.MapPost("/api/instellingen/import", async (PluginImport v, VolledigeExport export, GebruikersOpslag users, StreamSessies sessies, Verbindingen verbindingen, CancellationToken ct) =>
        {
            byte[] bestand;
            try { bestand = Convert.FromBase64String(v.Bestand ?? ""); } catch (FormatException) { return Results.BadRequest(new Melding("Het bestand is niet goed meegestuurd.")); }
            try { export.Controleer(bestand, v.Wachtwoord ?? "", accounts => { _ = users.ControleerAccountsImport(accounts); }); users.ImporteerAccounts(await export.ImporteerAsync(bestand, v.Wachtwoord ?? "", ct)); }
            catch (Exception e) when (e is ExportFout or PluginPakketFout or InvalidDataException or JsonException) { return Results.BadRequest(new Melding(e.Message)); }
            sessies.Leeg();
            await verbindingen.VernieuwAsync();
            return Results.NoContent();
        });
        app.MapPost("/api/instellen/import/voorbeeld", (PluginImport v, VolledigeExport export, PluginBeheer beheer) =>
        {
            byte[] bestand;
            try { bestand = Convert.FromBase64String(v.Bestand ?? ""); } catch (FormatException) { return Results.BadRequest(new Melding("Het bestand is niet goed meegestuurd.")); }
            try
            {
                var geinstalleerd = beheer.Status().Select(p => p.Id).ToHashSet(StringComparer.Ordinal);
                return Results.Json(export.Voorbeeld(bestand, v.Wachtwoord ?? "", geinstalleerd), ServerJson.Default.ExportImportVoorbeeld);
            }
            catch (Exception e) when (e is ExportFout or PluginPakketFout) { return Results.BadRequest(new Melding(e.Message)); }
        });
        app.MapPost("/api/instellen/import", async (PluginImport v, VolledigeExport export, PluginBeheer beheer, GebruikersOpslag users, StreamSessies sessies, Verbindingen verbindingen, CancellationToken ct) =>
        {
            if (users.AccountsAan) return Results.Conflict(new Melding("Meld aan als beheerder om instellingen te importeren."));
            byte[] bestand;
            try { bestand = Convert.FromBase64String(v.Bestand ?? ""); } catch (FormatException) { return Results.BadRequest(new Melding("Het bestand is niet goed meegestuurd.")); }
            IReadOnlySet<string>? doelen = null;
            if (v.PluginDoelen is not null)
            {
                var bekend = beheer.Status().Select(p => p.Id).ToHashSet(StringComparer.Ordinal);
                if (v.PluginDoelen.Any(id => !PluginPakket.GeldigId(id) || !bekend.Contains(id))) return Results.BadRequest(new Melding("Selecteer alleen plugins die al zijn geïnstalleerd."));
                doelen = v.PluginDoelen.ToHashSet(StringComparer.Ordinal);
            }
            byte[]? accounts;
            try { export.Controleer(bestand, v.Wachtwoord ?? "", accounts => { _ = users.ControleerAccountsImport(accounts); }); accounts = await export.ImporteerAsync(bestand, v.Wachtwoord ?? "", ct, doelen); }
            catch (Exception e) when (e is ExportFout or PluginPakketFout or InvalidDataException or JsonException) { return Results.BadRequest(new Melding(e.Message)); }
            if (accounts is not null) users.ImporteerAccounts(accounts);
            sessies.Leeg();
            await verbindingen.VernieuwAsync();
            try { File.Delete(Path.Combine(data, "installatie-wizard-open")); } catch (IOException) { }
            return Results.NoContent();
        });
        app.MapPost("/api/instellen/test-json/voorbeeld", (TestInrichtingImport v) =>
        {
            byte[] bytes;
            try { bytes = Convert.FromBase64String(v.Bestand ?? ""); } catch (FormatException) { return Results.BadRequest(new Melding("Het bestand is niet goed meegestuurd.")); }
            var (voorbeeld, fout) = InrichtingTestBestand.VoorbeeldJson(bytes);
            return voorbeeld is null ? Results.BadRequest(new Melding(fout ?? "Het bestand is ongeldig.")) : Results.Json(voorbeeld, ServerJson.Default.TestInrichtingVoorbeeld);
        });
        app.MapPost("/api/instellen/test-json", async (HttpRequest request, GebruikersOpslag users, CancellationToken ct) =>
        {
            if (users.AccountsAan) return Results.Conflict(new Melding("Meld aan als beheerder om instellingen te importeren."));
            if (!request.HasFormContentType) return Results.BadRequest(new Melding("Stuur inrichting.json als formulierbestand mee."));
            var form = await request.ReadFormAsync(ct);
            var jsonFile = form.Files.GetFile("bestand");
            if (jsonFile is null || jsonFile.Length is 0 or > 1024 * 1024) return Results.BadRequest(new Melding("inrichting.json ontbreekt of is groter dan 1 MB."));
            var total = 0L;
            var zips = new Dictionary<string, byte[]>(StringComparer.OrdinalIgnoreCase);
            foreach (var zip in form.Files.Where(f => f.Name == "plugins"))
            {
                var naam = Path.GetFileName(zip.FileName);
                if (naam != zip.FileName || !naam.EndsWith(".zip", StringComparison.OrdinalIgnoreCase) || zip.Length == 0 || zip.Length > 24 * 1024 * 1024 || !zips.TryAdd(naam, []))
                    return Results.BadRequest(new Melding("Een plugin-ZIP heeft een ongeldige naam, grootte of is dubbel meegestuurd."));
                total += zip.Length;
                if (total > 24 * 1024 * 1024) return Results.BadRequest(new Melding("De plugin-ZIP's zijn samen groter dan 24 MB."));
                await using var memory = new MemoryStream();
                await zip.CopyToAsync(memory, ct);
                zips[naam] = memory.ToArray();
            }
            await using var jsonMemory = new MemoryStream();
            await jsonFile.CopyToAsync(jsonMemory, ct);
            var (gelukt, fout) = await InrichtingTestBestand.ImporteerJsonAsync(data, jsonMemory.ToArray(), zips);
            if (!gelukt) return Results.BadRequest(new Melding(fout ?? "Instellingen konden niet worden geïmporteerd."));
            try { File.Delete(Path.Combine(data, "installatie-wizard-open")); } catch (IOException) { }
            return Results.NoContent();
        });
        app.MapDelete("/api/plugins/{id}", async (string id, bool? gegevens, PluginBeheer beheer, PluginInstellingen opslag, GebruikersOpslag users) =>
        {
            if (!await beheer.VerwijderAsync(id, gegevens == true)) return Results.NotFound();
            if (gegevens == true) opslag.Wis(id);
            users.TrekPluginBibliotheekSleutelsIn(id);
            return Results.NoContent();
        });
    }
}
