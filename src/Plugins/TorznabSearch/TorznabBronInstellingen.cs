using System.Text.Json;

static class TorznabBronInstellingen
{
    public static TorznabBron? Lees(Dictionary<string, JsonElement> instellingen, int nummer)
    {
        string Waarde(string sleutel) => instellingen.TryGetValue($"bron{nummer}{sleutel}", out var v) && v.ValueKind == JsonValueKind.String ? v.GetString()?.Trim() ?? "" : "";
        var url = Waarde("Url");
        var sleutel = Waarde("Sleutel");
        var type = Waarde("Type") switch
        {
            "Bitmagnet" => "Bitmagnet",
            var keuze when keuze.StartsWith("Prowlarr", StringComparison.OrdinalIgnoreCase) => "Prowlarr",
            _ => "Torznab",
        };
        if (url.Length == 0 || (sleutel.Length == 0 && type != "Bitmagnet")) return null;
        var naam = Waarde("Naam");
        if (naam.Length == 0) naam = type == "Torznab" ? $"Bron {nummer}" : type;
        return Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme is "http" or "https"
            ? new TorznabBron(naam, uri, sleutel, type)
            : new TorznabBron(naam, null, "", type);
    }
    public static Uri MaakZoekUrl(TorznabBron bron, string tekst)
    {
        var builder = new UriBuilder(bron.Url!);
        var pad = bron.Type == "Bitmagnet" ? "/torznab/api" : "/api";
        var bestaandPad = builder.Path.TrimEnd('/');
        if (bron.Type == "Bitmagnet" && bestaandPad.EndsWith("/torznab", StringComparison.OrdinalIgnoreCase))
            builder.Path = bestaandPad + "/api";
        else if (!bestaandPad.EndsWith(pad, StringComparison.OrdinalIgnoreCase))
            builder.Path = bestaandPad + pad;

        var query = System.Web.HttpUtility.ParseQueryString(builder.Query);
        if (bron.Sleutel.Length > 0) query["apikey"] = bron.Sleutel;
        query["t"] = "search";
        query["q"] = tekst;
        builder.Query = query.ToString();
        return builder.Uri;
    }
}
