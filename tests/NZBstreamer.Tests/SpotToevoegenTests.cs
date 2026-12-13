extern alias spot;
using System.Security.Cryptography;
using System.Text;
using NZBstreamer.Core.Spotnet;
using spot::NZBstreamer.Plugins.SpotToevoegen;

namespace NZBstreamer.Tests;

public sealed class SpotToevoegenTests
{
    private static readonly byte[] Nzb = "<nzb><file><segments><segment bytes=\"500\" number=\"1\">a@b</segment></segments></file></nzb>"u8.ToArray();
    private static readonly SpotInvoer Invoer = new(1, ["a9", "b4", "d7"], "Mijn test & film", "Tester", "tag", "Regel één\nRegel twee", "");

    [Test]
    public void DeEigenSpotlezerAccepteertDeSpot()
    {
        using var sleutel = RSA.Create(1024);
        var artikelen = SpotArtikelen.Maak(sleutel, Invoer, Nzb, SpotInvoer.NzbGrootte(Nzb)!.Value, DateTimeOffset.UtcNow);
        var spotArtikel = artikelen[^1];

        var van = spotArtikel.Koppen[0]["From: ".Length..];
        var kop = SpotKopLezer.Lees(spotArtikel.Onderwerp, van, DateTimeOffset.UtcNow, spotArtikel.MessageId)!;
        var volledig = SpotDetail.Lees(spotArtikel.MessageId, spotArtikel.Koppen.ToList())!;

        Assert.Multiple(() =>
        {
            Assert.That(kop.Geverifieerd, Is.True);
            Assert.That(kop.Titel, Is.EqualTo("Mijn test & film"));
            Assert.That(kop.Categorie, Is.EqualTo(0));
            Assert.That(kop.SubCats, Is.EqualTo(new[] { "a9", "b4", "d7" }));
            Assert.That(kop.Grootte, Is.EqualTo(500));
            Assert.That(volledig.Geverifieerd, Is.True);
            Assert.That(volledig.Nzb, Is.EqualTo(artikelen.Take(artikelen.Count - 1).Select(a => a.MessageId)));
        });
    }

    [Test]
    public void OngeldigeInvoerWordtGeweigerd()
    {
        Assert.That(Invoer.Controleer(), Is.Null);
        Assert.That((Invoer with { Titel = "a|b" }).Controleer(), Is.Not.Null);
        Assert.That((Invoer with { Afzender = "x\r\ny" }).Controleer(), Is.Not.Null);
        Assert.That(SpotInvoer.NzbGrootte(Encoding.ASCII.GetBytes("<html/>")), Is.Null);
    }
}
