using Microsoft.AspNetCore.Http;

namespace NZBstreamer.Server;

/// <summary>Geeft de interne ffmpeg/ffprobe-aanvraag dezelfde streamtoegang als de oorspronkelijke aanvraag.</summary>
internal static class StreamAuthenticatie
{
    internal static Dictionary<string, string> MaakKoppen(HttpRequest request, string? wachtwoord)
    {
        var headers = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase);
        if (!string.IsNullOrEmpty(wachtwoord)) headers["X-Wachtwoord"] = wachtwoord;

        if (request.Cookies.TryGetValue(GebruikersOpslag.SessieCookie, out var sessie) && !string.IsNullOrEmpty(sessie))
            headers["Cookie"] = $"{GebruikersOpslag.SessieCookie}={sessie}";

        var autorisatie = request.Headers.Authorization.FirstOrDefault();
        if (!string.IsNullOrWhiteSpace(autorisatie) && autorisatie.StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase))
            headers["Authorization"] = autorisatie;
        else if (request.Query["sleutel"].FirstOrDefault() is { Length: > 0 } sleutel)
            headers["Authorization"] = "Bearer " + sleutel;

        return headers;
    }
}
