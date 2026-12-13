namespace NZBstreamer.Server;

public sealed record ProxyOverzicht(IReadOnlyList<string> Eigen, IReadOnlyList<string> Vast, IReadOnlyList<string> Herkend, string? JouwAdres);
public sealed record ProxyWijziging(List<string>? Adressen);

/// <summary>Beheer van de vertrouwde proxies; alleen voor beheerders (alles onder /api/instellingen).</summary>
internal static class ProxyRoutes
{
    public static void MapProxyRoutes(this WebApplication app)
    {
        app.MapGet("/api/instellingen/proxies", (HttpContext ctx, ProxyBeheer beheer) =>
            Results.Json(new ProxyOverzicht(beheer.Eigen, beheer.Vast, beheer.Herkend, ctx.Connection.RemoteIpAddress?.ToString()), ServerJson.Default.ProxyOverzicht));
        app.MapPut("/api/instellingen/proxies", (ProxyWijziging w, ProxyBeheer beheer) =>
        {
            var adressen = (w.Adressen ?? []).Select(a => a?.Trim() ?? "").Where(a => a.Length > 0).ToList();
            var fout = adressen.Count > 50 ? "Geef hooguit 50 adressen of reeksen op."
                : adressen.FirstOrDefault(a => !VertrouwdeProxies.Geldig(a)) is { } slecht ? $"'{slecht}' is geen adres, of de reeks is veel te ruim." : null;
            if (fout is not null) return Results.BadRequest(new Fouten(new() { ["adressen"] = fout }));
            beheer.Bewaar(adressen);
            return Results.NoContent();
        });
    }
}
