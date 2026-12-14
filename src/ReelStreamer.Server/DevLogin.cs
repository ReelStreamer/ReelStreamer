using System.Net;

namespace ReelStreamer.Server;

/// <summary>
/// Ontwikkelstand: meldt zonder wachtwoord aan als de eerste beheerder. Alleen actief als de instelling
/// DevLogin IP-adressen noemt (komma-gescheiden), en alleen voor verzoeken vanaf die adressen.
/// </summary>
public sealed class DevLogin
{
    private readonly HashSet<IPAddress> adressen = [];

    public DevLogin(string? instelling)
    {
        foreach (var deel in (instelling ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries))
            if (IPAddress.TryParse(deel, out var adres)) adressen.Add(Normaal(adres));
    }

    public bool Aan => adressen.Count > 0;

    public bool Bevat(IPAddress adres) => adressen.Contains(Normaal(adres));

    public GebruikerSessie? Sessie(HttpContext ctx, GebruikersOpslag opslag)
    {
        if (!Aan || !Toegestaan(ctx.Connection.RemoteIpAddress, ctx.Request.Headers["X-Forwarded-For"].ToString(), ctx.Request.Host.Host))
            return null;
        using var c = opslag.Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT id,naam,rol FROM gebruikers WHERE rol='beheerder' ORDER BY id LIMIT 1";
        using var r = cmd.ExecuteReader();
        return r.Read() ? new(new(r.GetInt64(0), r.GetString(1), r.GetString(2)), false, null) : null;
    }

    public bool Toegestaan(IPAddress? verbinding, string? doorgestuurd, string host)
    {
        // Alleen een IP-adres of localhost als Host: een vreemde domeinnaam (DNS-rebinding) krijgt niets.
        if (!string.Equals(host, "localhost", StringComparison.OrdinalIgnoreCase) && !IPAddress.TryParse(host.Trim('[', ']'), out _))
            return false;
        if (verbinding is null) return false;
        var client = Normaal(verbinding);
        // Achter de eigen nginx is de verbinding loopback; het laatste adres is door nginx zelf toegevoegd.
        if (IPAddress.IsLoopback(client) && !string.IsNullOrWhiteSpace(doorgestuurd))
        {
            if (!IPAddress.TryParse(doorgestuurd.Split(',')[^1].Trim(), out var echt)) return false;
            client = Normaal(echt);
        }
        return adressen.Contains(client);
    }

    private static IPAddress Normaal(IPAddress adres) => adres.IsIPv4MappedToIPv6 ? adres.MapToIPv4() : adres;
}
