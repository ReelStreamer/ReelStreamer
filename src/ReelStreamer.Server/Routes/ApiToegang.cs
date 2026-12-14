namespace ReelStreamer.Server;

/// <summary>Wat een API-sleutel mag openen.</summary>
internal static class ApiToegang
{
    /// <summary>Sleutel die een gebruiker zelf maakt om de server te bevragen.</summary>
    public const string Scope = "api";

    /// <param name="scope">Scope van de sleutel.</param>
    /// <param name="streamId">De NZB als dit een streamaanvraag is.</param>
    /// <param name="gedeeld">Route die elke gebruiker mag, zoals spots en streams.</param>
    public static bool Mag(HttpRequest aanvraag, string? scope, string? streamId, bool gedeeld)
    {
        if (scope == Scope)
        {
            // Alleen in de kop: een adres komt in logboeken en geschiedenis terecht.
            if (!aanvraag.Headers.Authorization.ToString().StartsWith("Bearer ", StringComparison.OrdinalIgnoreCase)) return false;
            var streamSleutel = HttpMethods.IsPost(aanvraag.Method) && aanvraag.Path.StartsWithSegments("/api/sleutels/stream");
            return gedeeld || streamSleutel;
        }

        // Een afspeelsleutel opent alleen zijn eigen stream.
        return streamId is not null && scope is not null
            && (scope == "bibliotheek:" + streamId || scope.StartsWith("bibliotheek:" + streamId + ":plugin:", StringComparison.Ordinal));
    }
}
