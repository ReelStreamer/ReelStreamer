extern alias spot;
using System.Security.Cryptography;
using System.Text;
using ReelStreamer.Core.Spotnet;
using spot::ReelStreamer.Plugins.SpotToevoegen;

namespace ReelStreamer.Tests;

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
    public void AfbeeldingKomtInDeSpot()
    {
        byte[] png = [0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0, 0, 0, 13, .. "IHDR"u8, 0, 0, 1, 44, 0, 0, 0, 200];
        var afbeelding = SpotAfbeelding.Lees(png)!;
        using var sleutel = RSA.Create(1024);
        var artikelen = SpotArtikelen.Maak(sleutel, Invoer, Nzb, 500, DateTimeOffset.UtcNow, afbeelding);
        var volledig = SpotDetail.Lees(artikelen[^1].MessageId, artikelen[^1].Koppen.ToList())!;

        Assert.Multiple(() =>
        {
            Assert.That((volledig.AfbeeldingBreedte, volledig.AfbeeldingHoogte), Is.EqualTo(((int?)300, (int?)200)));
            Assert.That(volledig.Afbeelding, Is.EqualTo(new[] { artikelen[^2].MessageId }));
            Assert.That(SpotAfbeelding.Lees(new byte[100]), Is.Null);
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
