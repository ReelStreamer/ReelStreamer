using System.Collections.Concurrent;
using Microsoft.Data.Sqlite;

namespace ReelStreamer.Core.Spotnet;

/// <summary>
/// Totalen tellen is het dure deel van een overzicht (alle spots: seconden). Daarom bewaard per zoekvraag; na een wijziging
/// in de database geldt een groot totaal nog even, terwijl op de achtergrond opnieuw geteld wordt.
/// </summary>
public sealed partial class SpotIndex
{
    private const int DirectHertellenOnder = 5000;
    private readonly ConcurrentDictionary<string, (long Versie, int Totaal)> tellingen = new(StringComparer.Ordinal);
    private readonly ConcurrentDictionary<string, bool> wordtGeteld = new(StringComparer.Ordinal);

    /// <summary>De totalen van de standaardoverzichten alvast tellen, zodat de eerste bezoeker niet hoeft te wachten.</summary>
    public void VoorverwarmOverzichten()
    {
        List<SpotZoekVraag> vragen = [new(Gegroepeerd: true), new(), new(Categorie: 0, SubCats: ["z1"], Gegroepeerd: true, PerSerie: true)];
        foreach (var sub in (string[])["z0", "z1", "z2", "z3"]) vragen.Add(new(Categorie: 0, SubCats: [sub], Gegroepeerd: true));
        foreach (var categorie in (int[])[1, 2, 3]) vragen.Add(new(Categorie: categorie, Gegroepeerd: true));
        foreach (var vraag in vragen) Zoek(vraag with { PerPagina = 1 });
        Series(null, 1, 1);      // de eerste keer groeperen duurt seconden
    }

    // Grootte en schrijftijd van database en WAL: verandert bij elke wijziging, zonder een verbinding open te houden.
    private long DataVersie()
    {
        var bestand = new SqliteConnectionStringBuilder(verbinding).DataSource;
        long versie = 0;
        foreach (var info in new[] { new FileInfo(bestand), new FileInfo(bestand + "-wal") })
            if (info.Exists) versie = HashCode.Combine(versie, info.Length, info.LastWriteTimeUtc.Ticks);
        return versie;
    }

    private int Tel(SqliteCommand vraag, string sql, Action<SqliteConnection> functies)
    {
        var waarden = vraag.Parameters.Cast<SqliteParameter>().Select(p => (p.ParameterName, p.Value)).ToArray();
        var sleutel = sql + "\n" + string.Join('\n', waarden.Select(w => $"{w.ParameterName}={w.Value}"));
        var versie = DataVersie();
        if (tellingen.TryGetValue(sleutel, out var oud))
        {
            if (oud.Versie == versie) return oud.Totaal;
            if (oud.Totaal >= DirectHertellenOnder)
            {
                if (wordtGeteld.TryAdd(sleutel, true))
                    _ = Task.Run(() =>
                    {
                        try { Bereken(); }
                        catch (Exception e) when (e is SqliteException or ObjectDisposedException) { }
                        finally { wordtGeteld.TryRemove(sleutel, out _); }
                    });
                return oud.Totaal;
            }
        }
        return Bereken();

        int Bereken()
        {
            using var c = Open();
            functies(c);
            using var cmd = c.CreateCommand();
            cmd.CommandText = sql;
            foreach (var (naam, waarde) in waarden) cmd.Parameters.AddWithValue(naam, waarde);
            var totaal = Convert.ToInt32(cmd.ExecuteScalar());
            if (tellingen.Count > 500) tellingen.Clear();
            tellingen[sleutel] = (versie, totaal);
            return totaal;
        }
    }
}
