using System.IO.Compression;
using System.Text.Json;
using System.Text.Json.Serialization;
using System.Xml;
using System.Xml.Linq;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Server;

internal sealed record CatalogusRij(string MessageId, string Titel, string? Serie, FilmInfo? Info, string Nfo,
    List<AfleveringSpot>? Afleveringen = null)
{
    /// <summary>Spots waarvan het beeld als poster mag dienen, ook als ze niet gekozen zijn.</summary>
    [JsonIgnore] public List<AfleveringSpot>? PosterBronnen { get; init; }
}
internal sealed record CatalogusBlok(int Versie, string Soort, int Pagina, int Totaal, List<CatalogusRij> Titels);

[JsonSourceGenerationOptions(JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(CatalogusBlok))]
internal sealed partial class CatalogusJson : JsonSerializerContext;

internal static class CatalogusRoutes
{
    public static void MapCatalogus(this WebApplication app)
    {
        app.MapGet("/api/spots/catalogus.zip", (string soort, int pagina, int aantal,
            bool? posters, bool? keuze, AfbeeldingCache cache, SpotIndex index, InstellingenOpslag opslag, Tmdb tmdb, HttpContext ctx, CancellationToken ct) =>
        {
            if (soort is not ("films" or "series") || pagina is < 1 or > 100000 || aantal is < 1 or > 500)
                return Results.BadRequest();
            ctx.Response.Headers.CacheControl = "private, no-store";
            var metadata = opslag.LeesInstellingen().MetadataOfStandaard.Aan && tmdb.Ingesteld;
            var rijen = new List<CatalogusRij>(aantal);
            var bron = new List<(string Id, string Titel, string? Serie, DateTimeOffset Datum, string SubCats)>(aantal);
            int totaal;
            if (soort == "series")
            {
                var lijst = index.Series(null, pagina, aantal, catalogus: true);
                totaal = lijst.Totaal;
                foreach (var s in lijst.Series) bron.Add((s.MessageId, s.Titel, s.Sleutel, s.Laatste, ""));
            }
            else
            {
                var lijst = index.Zoek(new SpotZoekVraag(Categorie: 0, SubCats: ["z0"],
                    Pagina: pagina, PerPagina: aantal, Gegroepeerd: true), catalogus: true);
                totaal = lijst.Totaal;
                foreach (var s in lijst.Spots) bron.Add((s.MessageId, s.Titel, null, s.Datum, $"|{string.Join('|', s.SubCats)}|"));
            }

            var afleveringen = soort == "series" ? index.CatalogusSpots(bron.Select(s => s.Serie!), ct) : null;
            // keuze=true: per aflevering al één release, ook uit seizoenspakketten. Oudere ontvangers kiezen zelf uit alle spots.
            var gekozen = afleveringen != null && keuze == true ? index.Keuzes(afleveringen) : afleveringen;
            var gegevens = metadata
                ? tmdb.VoorCatalogus(bron.Select(s => (s.Id, s.Titel)), index.ImdbVoorCatalogus(bron.Select(s => s.Id), ct), ct)
                : new Dictionary<string, FilmInfo>();
            foreach (var (id, titel, serie, datum, subcats) in bron)
            {
                ct.ThrowIfCancellationRequested();
                // Een verzamelpakket is geen losse film: met de gegevens van één deel zou het die film verdringen.
                var info = serie is null && FilmVersie.IsVerzameling(titel) ? null : gegevens.GetValueOrDefault(id);
                var basis = ReleaseNaam.Lees(titel);
                var naam = info?.Titel ?? (string.IsNullOrWhiteSpace(basis.Titel) ? titel : basis.Titel);
                var spot = serie is null ? index.GewoneVersie(id, titel, subcats, info?.TmdbId) : id;
                rijen.Add(new(spot, naam, serie, info, Nfo(serie != null, naam, info?.Jaar ?? basis.Jaar, info, datum),
                    gekozen?[serie!]) { PosterBronnen = afleveringen?[serie!] ?? (spot == id ? null : [new(id, titel, null, null, null, 0, datum)]) });
            }
            return Results.File(PakIn(new(1, soort, pagina, totaal, rijen), posters == true ? cache : null, ct), "application/zip", "catalogus.zip");
        });
    }

    // Alleen op verzoek. Oudere ontvangers accepteren precies één bestand.
    internal static byte[] PakIn(CatalogusBlok blok, AfbeeldingCache? cache = null, CancellationToken ct = default)
    {
        using var buffer = new MemoryStream();
        using (var zip = new ZipArchive(buffer, ZipArchiveMode.Create, leaveOpen: true))
        {
            using (var bestand = zip.CreateEntry("catalogus.json", CompressionLevel.Fastest).Open())
                JsonSerializer.Serialize(bestand, blok, CatalogusJson.Default.CatalogusBlok);
            if (cache != null)
            {
                var ruimte = 64 * 1024 * 1024;
                for (var i = 0; i < blok.Titels.Count && ruimte > 0; i++)
                {
                    ct.ThrowIfCancellationRequested();
                    var rij = blok.Titels[i];
                    var beeld = cache.Lokaal(rij.MessageId) ??
                        (rij.PosterBronnen ?? rij.Afleveringen)?.Select(a => cache.Lokaal(a.MessageId)).FirstOrDefault(a => a != null);
                    if (beeld == null) continue;
                    byte[] bytes;
                    try
                    {
                        using var bron = File.OpenRead(beeld.Pad);
                        if (bron.Length is <= 0 or > 5242880 || bron.Length > ruimte) continue;
                        bytes = new byte[bron.Length];
                        bron.ReadExactly(bytes);
                    }
                    catch (IOException) { continue; } // De cache kan ondertussen opgeschoond zijn.
                    if (AfbeeldingCache.Soort(bytes) != beeld.Type) continue;
                    using var poster = zip.CreateEntry($"posters/{i}", CompressionLevel.NoCompression).Open();
                    poster.Write(bytes);
                    ruimte -= bytes.Length;
                }
            }
        }
        return buffer.ToArray();
    }

    /// <param name="datum">Wanneer de release op Usenet verscheen, niet wanneer deze client hem ophaalde.
    /// Jellyfin sorteert "Toegevoegd op" hiermee op de echte releasedatum in plaats van de syncdatum.</param>
    internal static string Nfo(bool serie, string titel, int? jaar, FilmInfo? info, DateTimeOffset? datum = null)
    {
        static string Tekst(string s) => string.Concat(s.Where(XmlConvert.IsXmlChar));
        var xml = new XElement(serie ? "tvshow" : "movie", new XElement("title", Tekst(titel)));
        if (datum.HasValue) xml.Add(new XElement("dateadded", datum.Value.UtcDateTime.ToString("yyyy-MM-dd HH:mm:ss")));
        if (jaar.HasValue) xml.Add(new XElement("year", jaar.Value));
        if (info != null)
        {
            xml.Add(new XElement("uniqueid", new XAttribute("type", "tmdb"), new XAttribute("default", "true"), info.TmdbId));
            if (info.ImdbId != null) xml.Add(new XElement("uniqueid", new XAttribute("type", "imdb"), info.ImdbId));
            if (info.Overzicht != null) xml.Add(new XElement("plot", Tekst(info.Overzicht)));
            if (info.Waardering != null) xml.Add(new XElement("rating", info.Waardering));
            if (info.Stemmen != null) xml.Add(new XElement("votes", info.Stemmen));
            foreach (var genre in info.Genres) xml.Add(new XElement("genre", Tekst(genre)));
            if (info.Poster != null) xml.Add(new XElement("thumb", new XAttribute("aspect", "poster"), info.Poster));
            if (info.Achtergrond != null) xml.Add(new XElement("fanart", new XElement("thumb", info.Achtergrond)));
        }
        return xml.ToString();
    }
}
