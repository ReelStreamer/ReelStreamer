extern alias media;
using System.Text.Json;
using NUnit.Framework;
using media::ReelStreamer.Plugins.LokaleMedia;

namespace ReelStreamer.Tests;

public sealed class LokaleMappenStreamTests
{
    private static List<string> Namen(string json)
        => [.. Mappen.Streambaar(JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(json)!).Select(m => m.Naam)];

    [TestCase("""{"films":"/m/f","series":"/m/s","streamen":"Series"}""", "Series")]
    [TestCase("""{"films":"/m/f","overzicht":true,"streamen":"-"}""", "")]
    [TestCase("""{"films":"/m/f","overzicht":false}""", "")]
    [TestCase("""{"films":"/m/f","series":"/m/s","overzicht":true,"streamen":""}""", "Films,Series")]
    public void AlleenAangevinkteMappenMogenGestreamdWorden(string instellingen, string verwacht)
        => Assert.That(string.Join(',', Namen(instellingen)), Is.EqualTo(verwacht));
}
