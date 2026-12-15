using System.Text.Json;

static class TorznabBronInstellingen
{
    public static TorznabBron? Lees(Dictionary<string, JsonElement> instellingen, int nummer)
    {
        string Waarde(string sleutel) => instellingen.TryGetValue($"bron{nummer}{sleutel}", out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()?.Trim() ?? "" : "";
        var url = Waarde("Url");
        var sleutel = Waarde("Sleutel");
        if (url.Length == 0 || sleutel.Length == 0) return null;
        var type = Waarde("Type").StartsWith("Prowlarr", StringComparison.OrdinalIgnoreCase) ? "Prowlarr" : "Torznab";
        var naam = Waarde("Naam");
        if (naam.Length == 0) naam = type == "Prowlarr" ? "Prowlarr" : $"Bron {nummer}";
        return Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https"
            ? new TorznabBron(naam, uri, sleutel, type)
            : new TorznabBron(naam, null, "", type);
    }
}
