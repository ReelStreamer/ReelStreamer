using Microsoft.AspNetCore.Http;

namespace ReelStreamer.Server;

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

        // Zonder cookie of sleutel (DevLogin): geef het adres van de kijker door, anders is de interne aanvraag 127.0.0.1.
        if (!headers.ContainsKey("Cookie") && !headers.ContainsKey("Authorization") && Kijker(request) is { } kijker)
            headers["X-Forwarded-For"] = kijker;

        return headers;
    }

    private static string? Kijker(HttpRequest request)
    {
        var verbinding = request.HttpContext.Connection.RemoteIpAddress;
        var doorgestuurd = request.Headers["X-Forwarded-For"].ToString();
        if (verbinding is not null && System.Net.IPAddress.IsLoopback(verbinding) && doorgestuurd.Length > 0)
            return doorgestuurd.Split(',')[^1].Trim();
        return verbinding?.ToString();
    }
}
