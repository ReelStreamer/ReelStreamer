using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class InrichtingBestandTests
{
    [Test]
    public async Task HetBestandUitDeDatamapWordtToegepastEnGewist()
    {
        var data = Path.Combine(Path.GetTempPath(), "inrichting-" + Guid.NewGuid().ToString("N"));
        Directory.CreateDirectory(data);
        var pad = Path.Combine(data, "inrichting.json");
        try
        {
            await File.WriteAllTextAsync(pad, """{"gebruikersmodus":"een"}""");

            Assert.That(await new InstallatieWizard(TextReader.Null, TextWriter.Null).ProbeerInrichtingBestandAsync(data), Is.True);
            Assert.That(File.Exists(pad), Is.False);
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            Directory.Delete(data, true);
        }
    }
}
