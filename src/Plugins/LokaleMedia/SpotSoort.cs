namespace ReelStreamer.Plugins.LokaleMedia;

/// <summary>Bepaalt uit de categorie van een spot in welke mediamap de download hoort.</summary>
public static class SpotSoort
{
    /// <summary>Spotnet: categorie 0 is beeld (z0 film, z1 serie, z2 boek, z3 erotiek), 1 geluid, 2 spellen, 3 apps.</summary>
    public static string Van(int categorie, IReadOnlyList<string> subcats) => categorie switch
    {
        1 => "muziek",
        2 => "Spellen",
        3 => "Apps",
        _ => subcats.Contains("z3") ? "Erotiek" : subcats.Contains("z2") ? "Boeken" : subcats.Contains("z1") ? "series" : "films",
    };

    /// <summary>De map binnen de soortmap: films, series en muziek volgens de namen, de rest krijgt een map met de titel.</summary>
    public static string Submap(string soort, string titel, IReadOnlyList<string> namen)
    {
        if (soort is "films" or "series" or "muziek" && Voorstel.Maak(titel, namen).Map is { Length: > 0 } map) return map;
        var schoon = Voorstel.Schoon(titel);
        return schoon.Length > 100 ? schoon[..100].Trim(' ', '.') : schoon;
    }
}
