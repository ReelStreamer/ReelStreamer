using System.Text.Json;
using ReelStreamer.Core.Instellingen;

namespace ReelStreamer.Server;

/// <summary>
/// "Spot toevoegen" kan het account van Verbindingen gebruiken (vinkje zelfdeAccount). Het adres om te plaatsen
/// blijft van de plugin, want bij veel aanbieders is dat een andere server dan om te lezen.
/// </summary>
internal static class NieuwsAccount
{
    public static Dictionary<string, JsonElement> Vul(string plugin, Dictionary<string, JsonElement> waarden, InstellingenOpslag opslag)
    {
        // Alleen deze meegeleverde plugin krijgt het wachtwoord van de nieuwsserver.
        if (plugin != "spottoevoegen" || !waarden.TryGetValue("zelfdeAccount", out var aan) || aan.ValueKind != JsonValueKind.True) return waarden;
        waarden["gebruiker"] = Tekst(opslag.LeesInstellingen().Verbindingen.Gebruiker);
        waarden["wachtwoord"] = Tekst(opslag.LeesGeheimen().NewsWachtwoord);
        return waarden;
    }

    private static JsonElement Tekst(string? waarde)
        => JsonSerializer.SerializeToElement(waarde ?? "", ServerJson.Default.String);
}
