namespace ReelStreamer.Core.Spotnet;

/// <summary>Wat er nog opgezocht moet worden, per categorie (0 films en series, 1 muziek, 2 spellen).</summary>
public sealed partial class SpotIndex
{
    private static string Wachtrij(int categorie) => "FROM spots s WHERE s.categorie = " + categorie switch
    {
        0 => "0 AND (s.subcats LIKE '%|z0|%' OR s.subcats LIKE '%|z1|%')",
        1 => "1",
        _ => "2",
    } + " AND NOT EXISTS (SELECT 1 FROM spot_film f WHERE f.spotid = s.messageid)";

    public List<(string MessageId, string Titel)> FilmsTeKoppelen(int max) => TeKoppelen(0, max);

    /// <summary>Nieuwste eerst.</summary>
    public List<(string MessageId, string Titel)> TeKoppelen(int categorie, int max)
    {
        var uit = new List<(string, string)>();
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = $"SELECT s.messageid, s.titel {Wachtrij(categorie)} ORDER BY s.datum DESC LIMIT $max";
        cmd.Parameters.AddWithValue("$max", max);
        using var r = cmd.ExecuteReader();
        while (r.Read()) uit.Add((r.GetString(0), r.GetString(1)));
        return uit;
    }

    public bool IsOpgezocht(string messageId)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT 1 FROM spot_film WHERE spotid = $m";
        cmd.Parameters.AddWithValue("$m", messageId);
        return cmd.ExecuteScalar() is not null;
    }

    public long AantalTeKoppelen(int categorie)
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT COUNT(*) " + Wachtrij(categorie);
        return (long)cmd.ExecuteScalar()!;
    }
}
