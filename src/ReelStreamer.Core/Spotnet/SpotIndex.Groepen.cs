using Microsoft.Data.Sqlite;

namespace ReelStreamer.Core.Spotnet;

public sealed partial class SpotIndex
{
    /// <summary>1: muziekspots kregen een nieuwe groep. 2: losse afleveringen die als seizoenspakket stonden ook.</summary>
    private const int GroepVersie = 2;

    /// <summary>Groepsleutel voor films/afleveringen en muziekalbums met verschillende audioformaten.</summary>
    public static string? Groepsleutel(int categorie, string titel) => categorie switch
    {
        0 => ReleaseNaam.Lees(titel).Sleutel,
        1 => MuziekSleutel.Van(titel),
        _ => null,
    };

    private static void VernieuwGroepen(SqliteConnection c)
    {
        using var lees = c.CreateCommand();
        lees.CommandText = "PRAGMA user_version";
        var versie = Convert.ToInt32(lees.ExecuteScalar());
        if (versie >= GroepVersie) return;
        if (versie < 1) Voer(c, "UPDATE spots SET groep = NULL WHERE categorie = 1");
        if (versie < 2) Voer(c, "UPDATE spots SET groep = NULL WHERE categorie = 0 AND groep GLOB '*|s[0-9][0-9]'");
        Voer(c, $"PRAGMA user_version = {GroepVersie}");
    }

    /// <summary>Spots van vóór de groepering (of na een betere lezer) alsnog een groep geven, in blokken.</summary>
    private static void VulGroepen(SqliteConnection c)
    {
        while (true)
        {
            var rijen = new List<(long Id, string? Groep)>();
            using (var sel = c.CreateCommand())
            {
                sel.CommandText = "SELECT id, messageid, titel, categorie FROM spots WHERE groep IS NULL AND categorie IN (0,1) LIMIT 5000";
                using var r = sel.ExecuteReader();
                while (r.Read()) rijen.Add((r.GetInt64(0), Groepsleutel(r.GetInt32(3), r.GetString(2)) ?? "spot|" + r.GetString(1)));
            }
            if (rijen.Count == 0) return;
            using var t = c.BeginTransaction();
            using var upd = c.CreateCommand();
            upd.Transaction = t;
            upd.CommandText = "UPDATE spots SET groep = $g WHERE id = $i";
            var g = upd.Parameters.Add("$g", SqliteType.Text);
            var i = upd.Parameters.Add("$i", SqliteType.Integer);
            foreach (var (id, groep) in rijen) { g.Value = groep; i.Value = id; upd.ExecuteNonQuery(); }
            t.Commit();
        }
    }
}
