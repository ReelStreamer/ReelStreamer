using System.Text.Json;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class NieuwsAccountTests
{
    private string map = "";
    [SetUp] public void Maak() => map = Directory.CreateTempSubdirectory("nzbs-account").FullName;
    [TearDown] public void Ruim() => Directory.Delete(map, true);

    [TestCase("spottoevoegen", true, "lezer")]
    [TestCase("spottoevoegen", false, "eigen")]
    [TestCase("anders", true, "eigen")]
    public void Account_van_Verbindingen_alleen_met_vinkje_en_voor_spot_toevoegen(string plugin, bool vinkje, string verwacht)
    {
        var opslag = new InstellingenOpslag(map);
        opslag.Bewaar(new Instellingen(new VerbindingInstellingen("news.voorbeeld", 563, Gebruiker: "lezer")), new Geheimen(NewsWachtwoord: "geheim"));
        var waarden = new Dictionary<string, JsonElement>
        {
            ["zelfdeAccount"] = JsonSerializer.SerializeToElement(vinkje),
            ["gebruiker"] = JsonSerializer.SerializeToElement("eigen"),
        };

        Assert.That(NieuwsAccount.Vul(plugin, waarden, opslag)["gebruiker"].GetString(), Is.EqualTo(verwacht));
    }
}
