namespace ReelStreamer.Core.Downloaden;

/// <summary>De film in een archief; <c>Versleuteld</c> = er was een wachtwoord nodig.</summary>
public sealed record ArchiefVideo(string Naam, long Grootte, bool Versleuteld);

/// <summary>Poort: een RAR uitpakken terwijl de volgende delen nog binnenkomen.</summary>
public interface IMeeUitpakker
{
    /// <summary>Leest uit het eerste deel welke film erin zit; bij niet precies één video is <c>Video</c> null.</summary>
    Task<(UitpakUitslag Uitslag, ArchiefVideo? Video)> LeesAsync(string eersteDeel, string? wachtwoord, CancellationToken ct);

    /// <summary>Schrijft de film naar <paramref name="naar"/>; true = compleet en het controlegetal klopt.</summary>
    /// <param name="deelBinnen">Wacht tot deel n (vanaf 1 = het tweede deel) compleet op schijf staat; false = komt niet.</param>
    Task<bool> PakVideoUitAsync(string eersteDeel, ArchiefVideo video, string? wachtwoord, Func<int, Task<bool>> deelBinnen, Stream naar, CancellationToken ct);

    /// <summary>Alles behalve de film (ondertitels, nfo), als alle delen er zijn.</summary>
    Task<bool> PakRestUitAsync(string eersteDeel, ArchiefVideo video, string? wachtwoord, string doel, CancellationToken ct);
}
