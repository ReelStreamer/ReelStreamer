namespace ReelStreamer.Core.Spotnet;

public sealed partial class SpotIndex
{
    /// <summary>
    /// Alleen titels zoeken, nieuwste eerst: zonder tellen, groeperen of reacties. Voor het koppelen van veel titels
    /// achter elkaar, waar <see cref="Zoek"/> te zwaar is. Geblokkeerde en verborgen spots doen niet mee.
    /// </summary>
    public List<(string MessageId, string Titel)> ZoekTitels(string tekst, int categorie, int max = 40)
    {
        var uit = new List<(string, string)>();
        if (ZoekUitdrukking(tekst, "titel", null) is not { } fts) return uit;
        using var c = Open();
        using var cmd = c.CreateCommand();
        // De + houdt SQLite weg van de datum- en categorie-index: eerst de tekstindex, die is hier veel selectiever.
        cmd.CommandText = """
            SELECT s.messageid, s.titel FROM spots s
            WHERE s.id IN (SELECT rowid FROM spots_fts WHERE spots_fts MATCH $q) AND +s.categorie = $c
              AND (s.spotterid IS NULL OR s.spotterid NOT IN (SELECT spotterid FROM geblokkeerd UNION ALL SELECT spotterid FROM zwartelijst))
              AND s.messageid NOT IN (SELECT messageid FROM verborgen)
            ORDER BY +s.datum DESC LIMIT $max
            """;
        cmd.Parameters.AddWithValue("$q", fts);
        cmd.Parameters.AddWithValue("$c", categorie);
        cmd.Parameters.AddWithValue("$max", max);
        using var r = cmd.ExecuteReader();
        while (r.Read()) uit.Add((r.GetString(0), r.GetString(1)));
        return uit;
    }
}
