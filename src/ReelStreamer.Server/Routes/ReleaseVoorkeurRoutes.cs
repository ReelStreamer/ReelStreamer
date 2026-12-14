using ReelStreamer.Core.Instellingen;

namespace ReelStreamer.Server;

/// <summary>Releasekeuze per gebruiker; zonder accounts geldt de ene instelling van de server.</summary>
internal static class ReleaseVoorkeurRoutes
{
    public static void MapReleaseVoorkeur(this WebApplication app)
    {
        app.MapGet("/api/ik/release", (HttpContext ctx, GebruikersOpslag users, InstellingenOpslag opslag) => Van(ctx, users, opslag));
        app.MapPut("/api/ik/release", (ReleaseVoorkeur r, HttpContext ctx, GebruikersOpslag users, InstellingenOpslag opslag) =>
        {
            var fouten = Fouten(r);
            if (fouten.Count > 0) return Results.BadRequest(new Fouten(fouten));
            if (users.AccountsAan && ctx.Items[GebruikersOpslag.ContextSleutel] is GebruikerSessie s)
                users.BewaarVoorkeuren(s.Gebruiker.Id, new(users.LeesVoorkeuren(s.Gebruiker.Id).Weergave, r));
            else opslag.Bewaar(opslag.LeesInstellingen() with { Release = r }, opslag.LeesGeheimen());
            return Results.NoContent();
        });
    }

    /// <summary>De voorkeur van de aangemelde gebruiker; zonder gebruiker (plugins, achtergrond) die van de beheerder.</summary>
    public static ReleaseVoorkeur Van(HttpContext? ctx, GebruikersOpslag users, InstellingenOpslag opslag)
    {
        if (users.AccountsAan)
        {
            var id = (ctx?.Items[GebruikersOpslag.ContextSleutel] as GebruikerSessie)?.Gebruiker.Id
                ?? users.LijstGebruikers().FirstOrDefault(u => u.Rol == "beheerder")?.Id;
            if (id is { } gebruiker) return users.LeesVoorkeuren(gebruiker).Release;
        }
        return opslag.LeesInstellingen().ReleaseOfStandaard;
    }

    public static Dictionary<string, string> Fouten(ReleaseVoorkeur r)
    {
        var fouten = new Dictionary<string, string>();
        if (r.MaxResolutie is not (480 or 576 or 720 or 1080 or 2160)) fouten["maxResolutie"] = "Kies 480, 576, 720, 1080 of 2160.";
        if (r.Codec is not (null or "H.264" or "H.265" or "AV1")) fouten["codec"] = "Kies H.264, H.265, AV1 of geen voorkeur.";
        if (r.MaxGrootteGb is < 1 or > 1000) fouten["maxGrootteGb"] = "Kies 1 tot 1000 GB, of leeg voor geen grens.";
        return fouten;
    }
}
