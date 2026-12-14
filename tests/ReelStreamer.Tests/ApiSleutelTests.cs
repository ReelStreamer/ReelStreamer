using Microsoft.AspNetCore.Http;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class ApiSleutelTests
{
    private static HttpRequest Aanvraag(string methode, string pad, bool inKop = true)
    {
        var ctx = new DefaultHttpContext();
        ctx.Request.Method = methode;
        ctx.Request.Path = pad;
        if (inKop) ctx.Request.Headers.Authorization = "Bearer abc";
        return ctx.Request;
    }

    [Test]
    public void EigenSleutelMagGedeeldeRoutesEnAfspeelsleutelsMaken()
    {
        Assert.That(ApiToegang.Mag(Aanvraag("GET", "/api/spots"), "api", null, gedeeld: true), Is.True);
        Assert.That(ApiToegang.Mag(Aanvraag("POST", "/api/sleutels/stream/x"), "api", null, gedeeld: false), Is.True);
    }

    [Test]
    public void EigenSleutelMagGeenSleutelsOfWachtwoordBeheren()
    {
        Assert.That(ApiToegang.Mag(Aanvraag("POST", "/api/sleutels"), "api", null, gedeeld: false), Is.False);
        Assert.That(ApiToegang.Mag(Aanvraag("PUT", "/api/ik/wachtwoord"), "api", null, gedeeld: false), Is.False);
    }

    [Test]
    public void EigenSleutelWerktNietInHetAdres() =>
        Assert.That(ApiToegang.Mag(Aanvraag("GET", "/api/spots", inKop: false), "api", null, gedeeld: true), Is.False);

    [Test]
    public void AfspeelsleutelOpentAlleenZijnEigenStream()
    {
        Assert.That(ApiToegang.Mag(Aanvraag("GET", "/api/stream/a", false), "bibliotheek:a", "a", true), Is.True);
        Assert.That(ApiToegang.Mag(Aanvraag("GET", "/api/stream/b", false), "bibliotheek:a", "b", true), Is.False);
        Assert.That(ApiToegang.Mag(Aanvraag("GET", "/api/spots", false), "bibliotheek:a", null, true), Is.False);
        Assert.That(ApiToegang.Mag(Aanvraag("GET", "/api/spots", false), null, null, true), Is.False);
    }

    [Test]
    public void SleutelVoorLokaalBestandOpentAlleenDatBestand()
    {
        var scope = ApiToegang.LokaalScope("Films", "Dune/Dune.mkv");
        bool Mag(string methode, string pad, string vraag)
        {
            var a = Aanvraag(methode, pad, false);
            a.QueryString = new QueryString(vraag);
            return ApiToegang.Mag(a, scope, null, gedeeld: true);
        }
        const string goed = "?soort=Films&pad=Dune%2FDune.mkv&sleutel=x";
        Assert.That(Mag("GET", ApiToegang.LokaalPad, goed), Is.True);
        Assert.That(Mag("GET", ApiToegang.LokaalPad, "?soort=Films&pad=Ander.mkv"), Is.False);
        Assert.That(Mag("GET", ApiToegang.LokaalPad, goed + "&pad=Ander.mkv"), Is.False);
        Assert.That(Mag("POST", ApiToegang.LokaalPad, goed), Is.False);
        Assert.That(Mag("GET", "/api/plugin/lokalemedia/omzetten", goed), Is.False);
        Assert.That(ApiToegang.Mag(Aanvraag("POST", "/api/sleutels/lokaal"), "api", null, gedeeld: false), Is.True);
    }
}
