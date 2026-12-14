using ReelStreamer.Core.Spotnet;

namespace ReelStreamer.Tests;

public class SerieOverzichtTests
{
    private static SpotKop Kop(string id, string titel, int dagenOud)
        => new(id, titel, "", "p", 0, ["z1"], 1000, DateTimeOffset.UtcNow.AddDays(-dagenOud), 7, true, "S");

    [Test]
    public async Task Elke_serie_staat_er_een_keer_met_al_haar_afleveringen()
    {
        var map = Directory.CreateTempSubdirectory("series").FullName;
        using (var index = new SpotIndex(map))
        {
            await index.BewaarAsync("free.pt", 10, [
                Kop("a@s", "Devs S01E01 1080p", 3), Kop("b@s", "Devs S01E02 1080p", 2), Kop("c@s", "Devs S01E02 720p", 4),
                Kop("d@s", "Devs S02E01 1080p", 1), Kop("e@s", "Devs Of War S01E01", 5),
            ], []);

            var lijst = index.Series(null, 1, 48);
            Assert.That(lijst.Totaal, Is.EqualTo(2));
            Assert.That((lijst.Series[0].Titel, lijst.Series[0].Afleveringen, lijst.Series[0].Spots, lijst.Series[0].MessageId), Is.EqualTo(("Devs", 3, 4, "d@s")));
            Assert.That(index.Series("war", 1, 48).Series.Single().Titel, Is.EqualTo("Devs Of War"));
            Assert.That(index.Afleveringen(lijst.Series[0].Sleutel).Select(a => a.MessageId), Is.EqualTo(new[] { "d@s", "a@s", "b@s", "c@s" }));
        }
        try { Directory.Delete(map, true); } catch (IOException) { }
    }
}
