using Microsoft.Data.Sqlite;
using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Tests;

[TestFixture]
public class MuziekSleutelTests
{
    private static string? Sleutel(string titel) => SpotIndex.Groepsleutel(1, titel);

    [TestCase("Focus - Focus 12 FLAC + MP3", "Focus - Focus 12 in DTS-HD-*HRA* ( OV )")]
    [TestCase("Genesis - Wind & Wuthering [SACD] 24-44.1", "Genesis - Wind And Wuthering [SA-CD en DTS]")]
    [TestCase("Fleetwood Mac - Mirage", "Fleetwood Mac - Mirage (Remastered)")]
    [TestCase("Alice Cooper - The Revenge (2025)", "Alice Cooper - The Revenge (2025)-GP-FLAC")]
    [TestCase("Bee Gees - Living Eyes in DTS-wav (op verzoek)", "Bee Gees living Eyes")]
    public void AndereUitgave_IsHetzelfdeAlbum(string a, string b) => Assert.That(Sleutel(a), Is.EqualTo(Sleutel(b)));

    [TestCase("A State Of Trance Ibiza (2015)", "A State Of Trance Ibiza (2016)")]
    [TestCase("TIME LIFE - AM GOLD - 1962 - FLAC", "TIME LIFE - AM GOLD - 1963 - FLAC")]
    [TestCase("Black Sabbath - Paranoid-cd-01", "Black Sabbath - Paranoid-cd-02")]
    public void AndereJarenEnSchijven_BlijvenApart(string a, string b) => Assert.That(Sleutel(a), Is.Not.EqualTo(Sleutel(b)));

    [Test]
    public async Task OudeMuziekGroep_WordtEenmaligVernieuwd()
    {
        var map = Directory.CreateTempSubdirectory("nzbs-muziek").FullName;
        try
        {
            using (var index = new SpotIndex(map))
                await index.BewaarAsync("free.pt", 1, [new("1@s", "Adele - 25 [SACD]", "", "p", 1, ["a0"], 1, DateTimeOffset.UtcNow, 7, true, "S")], []);
            using (var c = new SqliteConnection($"Data Source={Path.Combine(map, "spots.db")};Pooling=false"))
            {
                c.Open();
                using var cmd = c.CreateCommand();
                cmd.CommandText = "UPDATE spots SET groep = 'oud'; PRAGMA user_version = 0";
                cmd.ExecuteNonQuery();
            }
            using var opnieuw = new SpotIndex(map);
            Assert.That(opnieuw.Zoek(new SpotZoekVraag()).Spots[0].Groep, Is.EqualTo("muziek|adele 25"));
        }
        finally { Directory.Delete(map, true); }
    }
}
