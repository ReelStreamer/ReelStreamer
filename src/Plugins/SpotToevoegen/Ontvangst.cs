using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.WebUtilities;
using Microsoft.Net.Http.Headers;

namespace ReelStreamer.Plugins.SpotToevoegen;

/// <summary>Leest de multipart-aanvraag rechtstreeks naar schijf (geen tweede kopie in een tijdelijke map).</summary>
public sealed record Ontvangst(Dictionary<string, List<string>> Velden, List<FileInfo> Bestanden, FileInfo? Nzb, FileInfo? Afbeelding)
{
    public string Tekst(string naam) => Velden.TryGetValue(naam, out var v) ? v[0].Trim() : "";

    public static async Task<Ontvangst?> LeesAsync(HttpRequest req, string werkmap, CancellationToken ct)
    {
        if (!MediaTypeHeaderValue.TryParse(req.ContentType, out var type) || HeaderUtilities.RemoveQuotes(type.Boundary).Value is not { Length: > 0 } grens) return null;
        var velden = new Dictionary<string, List<string>>();
        var bestanden = new List<FileInfo>();
        FileInfo? nzb = null, afbeelding = null;
        var lezer = new MultipartReader(grens, req.Body) { BodyLengthLimit = null };
        var uploadmap = Directory.CreateDirectory(Path.Combine(werkmap, "bestanden")).FullName;
        while (await lezer.ReadNextSectionAsync(ct) is { } deel)
        {
            if (!ContentDispositionHeaderValue.TryParse(deel.ContentDisposition, out var kop)) continue;
            var veld = HeaderUtilities.RemoveQuotes(kop.Name).Value ?? "";
            var naam = HeaderUtilities.RemoveQuotes(kop.FileNameStar.HasValue ? kop.FileNameStar : kop.FileName).Value;
            if (naam is null)
            {
                using var tekst = new StreamReader(deel.Body);
                if (!velden.TryGetValue(veld, out var lijst)) velden[veld] = lijst = [];
                lijst.Add(await tekst.ReadToEndAsync(ct));
                continue;
            }
            if (naam.Length == 0) continue;
            var pad = veld == "bestanden" ? Path.Combine(uploadmap, VeiligeNaam(naam)) : Path.Combine(werkmap, veld == "nzb" ? "bron.nzb" : "poster");
            if (veld is not ("bestanden" or "nzb" or "afbeelding")) continue;
            await using (var uit = new FileStream(pad, FileMode.CreateNew)) await deel.Body.CopyToAsync(uit, ct);
            if (veld == "bestanden") bestanden.Add(new FileInfo(pad));
            else if (veld == "nzb") nzb = new FileInfo(pad);
            else afbeelding = new FileInfo(pad);
        }
        return new(velden, bestanden, nzb, afbeelding);
    }

    /// <summary>Alleen de naam zelf, met veilige ASCII-tekens; nooit een pad of een naam die met een punt of streepje begint.</summary>
    public static string VeiligeNaam(string naam)
    {
        var schoon = Regex.Replace(Path.GetFileName(naam.Replace('\\', '/')), "[^A-Za-z0-9 _.()+-]", "_").Trim(' ', '.', '-');
        return schoon.Length == 0 ? "bestand" : schoon[..Math.Min(120, schoon.Length)];
    }
}
