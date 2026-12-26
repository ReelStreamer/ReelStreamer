using System.Text.Json;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

/// <summary>De hele zoekindex opnieuw opbouwen, of na een herstart alleen het nieuwste stuk bijvullen.</summary>
public sealed partial class MeilisearchZoeker
{
    private const int Bijvullen = 20_000;              // ruim meer dan er bijkomt terwijl de server even uit staat
    private const double MaxVerschil = 0.01;
    private static readonly TimeSpan HerbouwNa = TimeSpan.FromHours(24);
    // Meilisearch werkt taken een voor een af; op een drukke server is lang wachten normaal en opnieuw beginnen zinloos.
    private static readonly TimeSpan LangsteTaak = TimeSpan.FromMinutes(30);
    private volatile bool volledig;                    // om gevraagd: niet bijvullen maar opnieuw opbouwen

    private async Task VulBijAsync(Config config, string naam, long na, CancellationToken ct)
    {
        while (index.IndexeerBatch(na) is { Count: > 0 } batch)
        {
            na = batch[^1].Id;
            var documenten = batch.Select(x => Omzetten(x.Spot)).ToArray();
            for (var poging = 1; ; poging++)
            {
                try { await VerstuurJsonAsync(config, HttpMethod.Post, $"indexes/{Uri.EscapeDataString(naam)}/documents", documenten, ct).ConfigureAwait(false); break; }
                catch (Exception e) when (poging < 5 && !ct.IsCancellationRequested && e is HttpRequestException or TaskCanceledException)
                {
                    await Task.Delay(TimeSpan.FromSeconds(2 * poging), ct).ConfigureAwait(false);      // zelfde documenten nog eens sturen kan geen kwaad
                }
            }
        }
    }

    private void Klaar(Config config)
    {
        actieveConfig = $"{config.Url}|{config.IndexNaam}";
        laatsteHerindex = DateTimeOffset.UtcNow;
        volledig = false;
        statusTekst = "Quicksearch-index beschikbaar";
    }

    private async Task HerindexeerAsync(CancellationToken ct)
    {
        await herindexeerSlot.WaitAsync(ct).ConfigureAwait(false);
        try { await HerindexeerBinnenAsync(ct).ConfigureAwait(false); }
        finally { herindexeerSlot.Release(); }
    }

    private async Task HerindexeerBinnenAsync(CancellationToken ct)
    {
        var klok = System.Diagnostics.Stopwatch.StartNew();
        var config = Configuratie(); if (config is null) return;
        var huidigAantal = index.AantalSpots();
        var vorigAantal = await LeesAantalAsync(config, ct).ConfigureAwait(false);
        if (!volledig && Math.Abs(vorigAantal - huidigAantal) <= huidigAantal * MaxVerschil && vorigAantal > 0)
        {
            await VulBijAsync(config, config.IndexNaam, Math.Max(0, index.HoogsteId() - Bijvullen), ct).ConfigureAwait(false);
            Klaar(config);
            return;
        }
        while (wijzigingen.Reader.TryRead(out _)) { }
        if (vorigAantal > 0 && huidigAantal > 0 && huidigAantal < vorigAantal * 0.1)
        {
            actieveConfig = $"{config.Url}|{config.IndexNaam}";
            laatsteHerindex = DateTimeOffset.UtcNow;
            statusTekst = "Herindexering overgeslagen: lokale database lijkt onvolledig";
            logger.LogWarning("Meilisearch-herindexering overgeslagen omdat de lokale spotdatabase sterk kleiner is dan de actieve index");
            return;
        }
        var nieuwIndex = config.IndexNaam + "_rebuild";
        using (var actiefVerzoek = MaakVerzoek(config, HttpMethod.Get, $"indexes/{Uri.EscapeDataString(config.IndexNaam)}"))
        using (var actief = await http.SendAsync(actiefVerzoek, ct).ConfigureAwait(false))
        {
            if (actief.StatusCode == System.Net.HttpStatusCode.NotFound) await MaakIndexAsync(config, config.IndexNaam, ct).ConfigureAwait(false);
            else actief.EnsureSuccessStatusCode();
        }
        using (var bestaandVerzoek = MaakVerzoek(config, HttpMethod.Get, $"indexes/{Uri.EscapeDataString(nieuwIndex)}"))
        using (var bestaand = await http.SendAsync(bestaandVerzoek, ct).ConfigureAwait(false))
        {
            if (bestaand.IsSuccessStatusCode) await VerstuurJsonAsync(config, HttpMethod.Delete, $"indexes/{Uri.EscapeDataString(nieuwIndex)}", (string[]?)null, ct).ConfigureAwait(false);
            else if (bestaand.StatusCode != System.Net.HttpStatusCode.NotFound) bestaand.EnsureSuccessStatusCode();
        }
        await MaakIndexAsync(config, nieuwIndex, ct).ConfigureAwait(false);
        await VerstuurJsonAsync(config, HttpMethod.Patch, $"indexes/{Uri.EscapeDataString(nieuwIndex)}/settings",
            new MeilisearchIndexInstellingen(["titel", "tag", "poster"], ["categorie", "subCats", "poster", "datum"], ["datum", "grootte", "titel"]), ct).ConfigureAwait(false);
        await VulBijAsync(config, nieuwIndex, 0, ct).ConfigureAwait(false);
        using (var swap = MaakVerzoek(config, HttpMethod.Post, "swap-indexes"))
        {
            swap.Content = JsonContent.Create(new[] { new MeilisearchSwap([config.IndexNaam, nieuwIndex]) }, MeilisearchJson.Default.MeilisearchSwapArray);
            using var antwoord = await http.SendAsync(swap, ct).ConfigureAwait(false); antwoord.EnsureSuccessStatusCode();
            await WachtOpTaakAsync(config, await TaakUidAsync(antwoord, ct).ConfigureAwait(false), ct).ConfigureAwait(false);
        }
        Klaar(config);
        klok.Stop();
        if (klok.Elapsed >= TimeSpan.FromSeconds(5))
            logger.LogWarning("Trage Meilisearch-herindexering: {Spots} spots, {DuurMs} ms", huidigAantal, klok.ElapsedMilliseconds);
    }

    private async Task WachtOpTaakAsync(Config config, long uid, CancellationToken ct)
    {
        if (uid <= 0) return;
        var einde = DateTimeOffset.UtcNow + LangsteTaak;
        for (var wacht = 100; DateTimeOffset.UtcNow < einde; wacht = Math.Min(wacht * 2, 2000))
        {
            string? status = null;
            try
            {
                using var request = MaakVerzoek(config, HttpMethod.Get, $"tasks/{uid}");
                using var response = await http.SendAsync(request, ct).ConfigureAwait(false); response.EnsureSuccessStatusCode();
                using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync(ct).ConfigureAwait(false), cancellationToken: ct).ConfigureAwait(false);
                status = doc.RootElement.GetProperty("status").GetString();
            }
            catch (Exception e) when (!ct.IsCancellationRequested && e is TaskCanceledException) { }      // te druk om te antwoorden; de taak loopt door
            if (status == "succeeded") return;
            if (status is "failed" or "canceled") throw new IOException("Meilisearch heeft een indexertaak afgekeurd.");
            await Task.Delay(wacht, ct).ConfigureAwait(false);
        }
        throw new TimeoutException("Meilisearch-indexertaak duurde te lang.");
    }
}
