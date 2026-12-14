using System.Text.Json;
using System.Text.Json.Serialization;

namespace ReelStreamer.Server;

/// <summary>Of een taak mag draaien en tussen welke uren (servertijd). Van gelijk aan tot = de hele dag.</summary>
public sealed record TaakInstelling(bool Aan = true, int VanUur = 0, int TotUur = 0)
{
    public bool MagNu(int uur) => Aan && (VanUur == TotUur || (VanUur < TotUur ? uur >= VanUur && uur < TotUur : uur >= VanUur || uur < TotUur));
}

[JsonSerializable(typeof(Dictionary<string, TaakInstelling>))]
internal sealed partial class PlannerJson : JsonSerializerContext;

/// <summary>Bewaart de taakinstellingen in planner.json.</summary>
public sealed class PlannerOpslag(string map)
{
    private readonly string pad = Path.Combine(map, "planner.json");
    private readonly Lock slot = new();

    public TaakInstelling Lees(string id) { lock (slot) return Alles().GetValueOrDefault(id) ?? new TaakInstelling(); }

    public void Zet(string id, TaakInstelling instelling)
    {
        lock (slot)
        {
            var alles = Alles();
            alles[id] = instelling;
            File.WriteAllText(pad, JsonSerializer.Serialize(alles, PlannerJson.Default.DictionaryStringTaakInstelling));
        }
    }

    private Dictionary<string, TaakInstelling> Alles()
    {
        try { return File.Exists(pad) ? JsonSerializer.Deserialize(File.ReadAllText(pad), PlannerJson.Default.DictionaryStringTaakInstelling) ?? [] : []; }
        catch (JsonException) { return []; }
    }
}
