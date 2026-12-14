using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Http;
using ReelStreamer.PluginSdk;
using ReelStreamer.Plugins.SpotToevoegen;

var builder = Plugin.Bouwer(args);
var app = builder.Build().MetHealth();
var kern = app.Services.GetRequiredService<Kern>();

// Resten van een eerder afgebroken publicatie opruimen.
var werkmap = Path.Combine(kern.DataMap, "werk");
if (Directory.Exists(werkmap)) Directory.Delete(werkmap, true);

IResult Bestand(string naam, string type) => Results.File(Path.Combine(AppContext.BaseDirectory, naam), type);
app.MapGet("/beschikbaar", () => Results.Ok());
app.MapGet("/", () => Bestand("formulier.html", "text/html; charset=utf-8"));
app.MapGet("/formulier.js", () => Bestand("formulier.js", "text/javascript; charset=utf-8"));
app.MapGet("/categorieen.json", () => Bestand("categorieen.json", "application/json"));
app.MapPubliceren(kern, new Publicatie(kern.DataMap));

app.Run();

public sealed record Antwoord(string Melding);
public sealed record Gestart(string Taak);

[JsonSourceGenerationOptions(PropertyNamingPolicy = JsonKnownNamingPolicy.CamelCase)]
[JsonSerializable(typeof(Antwoord))]
[JsonSerializable(typeof(Gestart))]
[JsonSerializable(typeof(TaakStatus))]
internal sealed partial class PluginJson : JsonSerializerContext;
