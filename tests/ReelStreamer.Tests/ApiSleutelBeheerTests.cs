using System.Net;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public sealed class ApiSleutelBeheerTests
{
    private string map = null!;
    private GebruikersOpslag opslag = null!;
    private long gebruiker;

    [SetUp]
    public void Start()
    {
        map = Path.Combine(Path.GetTempPath(), "rs-sleutels-" + Guid.NewGuid().ToString("N"));
        opslag = new GebruikersOpslag(map);
        gebruiker = opslag.EersteGebruiker("baas", "wachtwoord-1234", IPAddress.Loopback, File.ReadAllText(Path.Combine(map, "gebruikers-instelcode.txt")).Trim(), [], new ReelStreamer.Core.Instellingen.ReleaseVoorkeur()).Gebruiker!.Id;
    }

    [TearDown]
    public void Ruim() => Directory.Delete(map, true);

    private bool Werkt(string sleutel) => opslag.VerifieerAanvraag(null, sleutel) is not null;

    [Test]
    public void LijstToontNaamEindeEnVerloopdatum()
    {
        var gemaakt = opslag.NieuweApiSleutel(gebruiker, "Jellyfin", "api", 30);
        var regel = opslag.LijstSleutels(gebruiker).Single();

        Assert.That(regel.Naam, Is.EqualTo("Jellyfin"));
        Assert.That(gemaakt.Sleutel, Does.EndWith(regel.Einde!));
        Assert.That(regel.Verloopt, Is.EqualTo(DateTimeOffset.UtcNow.AddDays(30)).Within(TimeSpan.FromMinutes(1)));
    }

    [Test]
    public void VernieuwenMaaktDeOudeOngeldig()
    {
        var oud = opslag.NieuweApiSleutel(gebruiker, "Jellyfin", "api");
        var nieuw = opslag.VernieuwApiSleutel(gebruiker, oud.Id)!;

        Assert.That(Werkt(oud.Sleutel), Is.False);
        Assert.That(Werkt(nieuw.Sleutel), Is.True);
        Assert.That(opslag.LijstSleutels(gebruiker).Single().Verloopt, Is.Null);
        Assert.That(opslag.VernieuwApiSleutel(gebruiker + 1, oud.Id), Is.Null);
    }

    [Test]
    public void IngetrokkenSleutelWerktNiet()
    {
        var sleutel = opslag.NieuweApiSleutel(gebruiker, "x", "api", 1);
        Assert.That(Werkt(sleutel.Sleutel), Is.True);
        Assert.That(opslag.TrekSleutelIn(gebruiker, sleutel.Id), Is.True);
        Assert.That(Werkt(sleutel.Sleutel), Is.False);
    }
}
