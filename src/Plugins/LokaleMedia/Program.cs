using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using ReelStreamer.PluginSdk;
using ReelStreamer.Plugins.LokaleMedia;

var builder = Plugin.Bouwer(args);
var app = builder.Build().MetHealth();
var kern = app.Services.GetRequiredService<Kern>();
app.MapMedia(kern, new Verplaatsing(kern));
app.Run();

public sealed record Antwoord(string Melding);
public sealed record Keuze(string Id, string Titel, string? Spot, string Soort, string Map, long Grootte, List<Bestand> Bestanden);
public sealed record Overzicht(List<Regel> Soorten, List<Keuze> Downloads);
public sealed record Opdracht(string Id, string Soort, string Map);

[JsonSourceGenerationOptions(JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(MapLijst))]
[JsonSerializable(typeof(Antwoord))]
[JsonSerializable(typeof(Overzicht))]
[JsonSerializable(typeof(Opdracht))]
[JsonSerializable(typeof(Voortgang))]
[JsonSerializable(typeof(List<MapInhoud>))]
[JsonSerializable(typeof(List<MapStand>))]
[JsonSerializable(typeof(List<OverzichtItem>))]
internal sealed partial class PluginJson : JsonSerializerContext;
