using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Streamen;

namespace ReelStreamer.Core.Downloaden;

/// <summary>Afspelen terwijl er nog wordt gedownload en uitgepakt.</summary>
public sealed partial class DownloadBeheer
{
    // Zwaarder dan dit is geen blu-ray (128 Mbit/s): dan houdt de download de speler altijd bij.
    private const double AltijdSnelGenoeg = 16 * 1024 * 1024;
    private const long BijnaKlaar = 600;            // seconden

    /// <summary>Telt per titel mee wat er binnenkomt terwijl iemand hem al bekijkt.</summary>
    public StreamVerkeer? Verkeer { get; init; }

    // De bestanden van een titel staan in een map met zijn id.
    private IArtikelBron BronVoor(string doel)
        => Verkeer?.Meet(Path.GetRelativePath(MapWortel, doel).Split(Path.DirectorySeparatorChar)[0], bron()) ?? bron();

    /// <summary>De film die nu wordt uitgepakt en al kan beginnen; null als dat (nog) niet kan.</summary>
    public GroeiendeVideo? Groeiend(string id) => taken.TryGetValue(id, out var t) && IsSpeelbaar(t) ? t.Mee!.Video : null;

    /// <summary>Eenmaal speelbaar blijft speelbaar, tenzij het uitpakken mislukt: dan gaat de download op de gewone manier verder.</summary>
    private static bool IsSpeelbaar(Taak taak)
    {
        if (taak.Mee?.Video is not { Mislukt: false } video || taak.Status.Fase is not ("downloaden" or "uitpakken")) return false;
        return taak.Speelbaar = taak.Speelbaar || video.GenoegOmTeStarten && HoudtDeSpelerBij(taak);
    }

    /// <summary>Gemeten over de hele download: één snel of traag moment telt niet.</summary>
    private static bool HoudtDeSpelerBij(Taak taak)
    {
        var s = taak.Status;
        if (s.Fase == "uitpakken") return true;
        var perSeconde = s.Gedaan * 1000d / Math.Max(1, Environment.TickCount64 - taak.Begin);
        return perSeconde >= AltijdSnelGenoeg || s.Totaal - s.Gedaan <= perSeconde * BijnaKlaar;
    }

    /// <summary>Een speler kan de halve film nog open hebben (Windows): daarom een nieuwe map in plaats van dezelfde.</summary>
    private static string NaMislukt(string map)
    {
        try { if (Directory.Exists(map)) Directory.Delete(map, recursive: true); return map; }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException) { return map + "-2"; }
    }
}
