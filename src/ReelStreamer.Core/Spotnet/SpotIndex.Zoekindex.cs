namespace ReelStreamer.Core.Spotnet;

public sealed partial class SpotIndex
{
    /// <summary>Het nummer van de nieuwste spot; 0 als er geen zijn.</summary>
    public long HoogsteId()
    {
        using var c = Open();
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT COALESCE(MAX(id), 0) FROM spots";
        return Convert.ToInt64(cmd.ExecuteScalar());
    }

    /// <summary>Leest een indexeerbatch vanaf de interne SQLite-id; dit houdt een volledige herindexering stabiel en begrensd in geheugen.</summary>
    public IReadOnlyList<(long Id, SpotRij Spot)> IndexeerBatch(long naId, int aantal = 2000)
    {
        using var c=Open(); using var cmd=c.CreateCommand(); cmd.CommandText="SELECT id,messageid,titel,tag,poster,categorie,subcats,grootte,datum,spotterid,groep FROM spots WHERE id>$i ORDER BY id LIMIT $n";
        cmd.Parameters.AddWithValue("$i",naId); cmd.Parameters.AddWithValue("$n",Math.Clamp(aantal,1,5000)); using var r=cmd.ExecuteReader(); var uit=new List<(long,SpotRij)>();
        while(r.Read()) uit.Add((r.GetInt64(0),new SpotRij(r.GetString(1),r.GetString(2),r.GetString(3),r.GetString(4),r.GetInt32(5),r.GetString(6).Split('|',StringSplitOptions.RemoveEmptyEntries),r.GetInt64(7),DateTimeOffset.FromUnixTimeSeconds(r.GetInt64(8)),r.IsDBNull(9)?null:r.GetString(9),Groep:r.IsDBNull(10)?null:r.GetString(10))));
        return uit;
    }
}
