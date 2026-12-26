using Microsoft.Data.Sqlite;

namespace ReelStreamer.Core.Spotnet;

/// <summary>Nieuw = (weer) aan de beurt, Wacht = net mislukt, Mislukt = hier komt niets meer uit.</summary>
public enum PakketStand { Nieuw, Wacht, Gelezen, Mislukt }

/// <summary>Welke bestanden er in een seizoenspakket zitten: één keer van Usenet gelezen en dan bewaard.</summary>
public sealed partial class SpotIndex
{
    private const int MaxPakketPogingen = 3;
    private static readonly TimeSpan PakketWacht = TimeSpan.FromDays(1);

    private const string PakketTabel = """
        CREATE TABLE IF NOT EXISTS pakket_inhoud (messageid TEXT PRIMARY KEY, namen TEXT NOT NULL, pogingen INTEGER NOT NULL, tijd INTEGER NOT NULL);
        CREATE TRIGGER IF NOT EXISTS pakket_weg AFTER DELETE ON spots BEGIN DELETE FROM pakket_inhoud WHERE messageid = old.messageid; END;

        """;

    /// <summary>Bewaart de bestandsnamen. Leeg = er staan geen herkenbare afleveringen in; dat hoeft niet opnieuw.</summary>
    public Task ZetPakketAsync(string messageId, IEnumerable<string> namen, CancellationToken ct = default) =>
        SchrijfAsync("INSERT OR REPLACE INTO pakket_inhoud (messageid, namen, pogingen, tijd) VALUES ($a, $b, $c, $d)", ct,
            messageId, string.Join('\n', namen), MaxPakketPogingen, DateTimeOffset.UtcNow.ToUnixTimeSeconds());

    /// <summary>Lezen lukte niet: na een dag opnieuw, hooguit drie keer.</summary>
    public Task PakketMisluktAsync(string messageId, CancellationToken ct = default) =>
        SchrijfAsync("INSERT INTO pakket_inhoud (messageid, namen, pogingen, tijd) VALUES ($a, '', 1, $b) ON CONFLICT(messageid) DO UPDATE SET pogingen = pogingen + 1, tijd = $b WHERE namen = ''",
            ct, messageId, DateTimeOffset.UtcNow.ToUnixTimeSeconds());

    /// <summary>Per seizoen het beste ongelezen pakket, nieuwste eerst.</summary>
    public List<AfleveringSpot> PakkettenTeLezen(CancellationToken ct = default)
    {
        using var c = Open();
        var standen = PakketStanden(c);
        using var cmd = c.CreateCommand();
        cmd.CommandText = $"SELECT messageid, titel, grootte, datum, groep FROM spots WHERE groep GLOB '*|s[0-9][0-9]' AND {Seriefilter}";
        var perSeizoen = new Dictionary<string, List<AfleveringSpot>>();
        using (var r = cmd.ExecuteReader())
            while (r.Read())
            {
                ct.ThrowIfCancellationRequested();
                var groep = r.GetString(4);
                if (!perSeizoen.TryGetValue(groep, out var lijst)) perSeizoen[groep] = lijst = [];
                lijst.Add(new(r.GetString(0), r.GetString(1), int.Parse(groep.AsSpan(groep.Length - 2)), null, ReleaseNaam.Lees(r.GetString(1)).Resolutie,
                    r.GetInt64(2), DateTimeOffset.FromUnixTimeSeconds(r.GetInt64(3))));
            }
        return [.. perSeizoen.Values.SelectMany(l => SerieKeuze.TeLezen(l, id => standen.GetValueOrDefault(id))).OrderByDescending(p => p.Datum)];
    }

    /// <summary>De ongelezen pakketten van één serie.</summary>
    public List<AfleveringSpot> PakkettenTeLezen(IEnumerable<AfleveringSpot> spots)
    {
        using var c = Open();
        var standen = PakketStanden(c);
        return [.. SerieKeuze.TeLezen(spots, id => standen.GetValueOrDefault(id))];
    }

    /// <summary>Eén release per aflevering, met wat er uit gelezen pakketten bekend is.</summary>
    public List<AfleveringSpot> Keuze(IReadOnlyList<AfleveringSpot> spots) => Keuzes(new() { [""] = [.. spots] })[""];

    public Dictionary<string, List<AfleveringSpot>> Keuzes(Dictionary<string, List<AfleveringSpot>> series)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT namen FROM pakket_inhoud WHERE messageid = $m AND namen <> ''";
        var id = cmd.Parameters.AddWithValue("$m", "");
        var inhoud = new Dictionary<string, string[]>();
        foreach (var pakket in series.Values.SelectMany(s => s).Where(s => s.Seizoen is not null && s.Aflevering is null))
        {
            id.Value = pakket.MessageId;
            if (cmd.ExecuteScalar() is string namen) inhoud[pakket.MessageId] = namen.Split('\n');
        }
        return series.ToDictionary(s => s.Key, s => SerieKeuze.Kies(s.Value, inhoud));
    }

    private static Dictionary<string, PakketStand> PakketStanden(SqliteConnection c)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT messageid, namen <> '', pogingen, tijd FROM pakket_inhoud";
        var opnieuw = (DateTimeOffset.UtcNow - PakketWacht).ToUnixTimeSeconds();
        var uit = new Dictionary<string, PakketStand>();
        using var r = cmd.ExecuteReader();
        while (r.Read())
            uit[r.GetString(0)] = r.GetBoolean(1) ? PakketStand.Gelezen : r.GetInt32(2) >= MaxPakketPogingen ? PakketStand.Mislukt
                : r.GetInt64(3) > opnieuw ? PakketStand.Wacht : PakketStand.Nieuw;
        return uit;
    }
}
