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

internal static class SnelheidstestRoutes
{
    public static void MapSnelheidstestRoutes(this RouteGroupBuilder inst)
    {
        // Snelheidstest (5.9): per aantal verbindingen MB/s, met segmenten van een geüploade NZB. ?stappen=1,4,8 (max 50),
        // standaard 1, 2, 4, … tot het ingestelde maximum. Elke stap ~5 s.
        inst.MapPost("/snelheidstest/{nzbId}", async (string nzbId, string? stappen, InstellingenOpslag opslag, NzbOpslag nzbs, VerbruikOpslag verbruik, CancellationToken ct) =>
        {
            if (nzbs.Lees(nzbId) is not { } nzb) return Results.NotFound();
            var v = opslag.LeesInstellingen().Verbindingen;
            if (string.IsNullOrWhiteSpace(v.Host)) return Results.Json(new Melding("Stel eerst een newsserver in."), ServerJson.Default.Melding, statusCode: 503);
            var lijst = (stappen ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries)
                .Select(s => int.TryParse(s, out var n) ? n : 0).Where(n => n is >= 1 and <= 50).Distinct().Order().ToList();
            if (lijst.Count == 0)
            {
                for (var n = 1; n < v.MaxVerbindingen; n *= 2) lijst.Add(n);
                lijst.Add(Math.Min(50, v.MaxVerbindingen));
            }
            var basis = Verbindingen.Maak(v, opslag.LeesGeheimen().NewsWachtwoord, 1);
            return Results.Ok(await Snelheidstest.MeetAsync(basis, nzb, lijst.Take(8).ToList(), TimeSpan.FromSeconds(5), ct, verbruik.BytesOntvangen));
        });
    }
}
