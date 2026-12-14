namespace ReelStreamer.Server;

/// <summary>Wat een API-sleutel mag openen.</summary>
internal static class ApiToegang
{
    /// <summary>Sleutel die een gebruiker zelf maakt om de server te bevragen.</summary>
    public const string Scope = "api";

    private const string Lokaal = "lokaal:";
    /// <summary>De route van de plugin Lokale media die een bestand geeft.</summary>
    public const string LokaalPad = "/api/plugin/lokalemedia/bestand";

    public static string LokaalScope(string soort, string pad) => Lokaal + soort + "\n" + pad;

    /// <param name="scope">Scope van de sleutel.</param>
    /// <param name="streamId">De NZB als dit een streamaanvraag is.</param>
    /// <param name="gedeeld">Route die elke gebruiker mag, zoals spots en streams.</param>
    public static bool Mag(HttpRequest aanvraag, string? scope, string? streamId, bool gedeeld)
    {
        if (scope == Scope)
        {
            // Alleen in de kop: een adres komt in logboeken en geschiedenis terecht.
            if (!aanvraag.Headers.Authorization.ToString().StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)) return false;
            var streamSleutel = HttpMethods.IsPost(aanvraag.Method) && (aanvraag.Path.StartsWithSegments("/api/sleutels/stream") || aanvraag.Path == "/api/sleutels/lokaal");
            return gedeeld || streamSleutel;
        }

        // Een sleutel voor een lokaal bestand opent alleen dat bestand.
        if (scope?.StartsWith(Lokaal, StringComparison.Ordinal) == true)
            return HttpMethods.IsGet(aanvraag.Method) && aanvraag.Path == LokaalPad
                && scope == LokaalScope(aanvraag.Query["soort"].ToString(), aanvraag.Query["pad"].ToString());

        // Een afspeelsleutel opent alleen zijn eigen stream.
        return streamId is not null && scope is not null
            && (scope == "bibliotheek:" + streamId || scope.StartsWith("bibliotheek:" + streamId + ":plugin:", StringComparison.Ordinal));
    }
}
