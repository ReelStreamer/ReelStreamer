using System.Security.Cryptography;
using Microsoft.Data.Sqlite;

namespace ReelStreamer.Server;

/// <param name="Dagen">Hoe lang de sleutel geldig is; leeg of 0 is onbeperkt.</param>
public sealed record ApiSleutelAanmaak(string? Naam, int? Dagen = null);
/// <param name="Einde">De laatste vier tekens, om de sleutel te herkennen.</param>
public sealed record ApiSleutelInfo(string Id, string Naam, DateTimeOffset Aangemaakt, DateTimeOffset? Verloopt, string? Einde);
public sealed record ApiSleutelEenmalig(string Id, string Naam, string Sleutel);

/// <summary>API-sleutels maken, tonen, vernieuwen en intrekken. Van de sleutel zelf wordt alleen de hash bewaard.</summary>
public sealed partial class GebruikersOpslag
{
    private const int MaxSleutelDagen = 3650;

    // Bestaande databases hebben deze kolommen nog niet.
    private static void VulSleutelKolommenAan(SqliteConnection c)
    {
        using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT name FROM pragma_table_info('api_sleutels')";
        var aanwezig = new HashSet<string>(StringComparer.Ordinal);
        using (var r = cmd.ExecuteReader()) while (r.Read()) aanwezig.Add(r.GetString(0));
        foreach (var (kolom, soort) in new[] { ("verloopt", "INTEGER"), ("geldig_dagen", "INTEGER"), ("einde", "TEXT") })
        {
            if (aanwezig.Contains(kolom)) continue;
            cmd.CommandText = $"ALTER TABLE api_sleutels ADD COLUMN {kolom} {soort}";
            cmd.ExecuteNonQuery();
        }
    }

    private static object Verloopt(long? dagen) => dagen is > 0 ? Nu() + dagen.Value * TimeSpan.TicksPerDay : DBNull.Value;
    private static DateTimeOffset Moment(long bewaard) => DateTimeOffset.FromUnixTimeSeconds(bewaard / TimeSpan.TicksPerSecond);

    public ApiSleutelEenmalig NieuweApiSleutel(long gebruikerId, string? naam, string? scope = null, int? dagen = null)
    {
        var label = string.IsNullOrWhiteSpace(naam) ? "Externe speler" : naam.Trim();
        if (label.Length > 80 || label.Any(char.IsControl)) throw new ArgumentException("De naam van de sleutel is ongeldig.");
        if (dagen is < 0 or > MaxSleutelDagen) throw new ArgumentException("Het aantal dagen is ongeldig.");
        var id = Guid.NewGuid().ToString("N"); var secret = NieuwToken(); var hash = HashToken(secret);
        try
        {
            using var c = Open(); using var cmd = c.CreateCommand();
            cmd.CommandText = "INSERT INTO api_sleutels (id,gebruiker_id,hash,naam,scope,aangemaakt,verloopt,geldig_dagen,einde) VALUES ($id,$u,$h,$n,$s,$nu,$v,$d,$e)";
            cmd.Parameters.AddWithValue("$id", id); cmd.Parameters.AddWithValue("$u", gebruikerId); cmd.Parameters.AddWithValue("$h", hash);
            cmd.Parameters.AddWithValue("$n", label); cmd.Parameters.AddWithValue("$s", (object?)scope ?? DBNull.Value); cmd.Parameters.AddWithValue("$nu", Nu());
            cmd.Parameters.AddWithValue("$v", Verloopt(dagen)); cmd.Parameters.AddWithValue("$d", dagen is > 0 ? dagen.Value : DBNull.Value);
            cmd.Parameters.AddWithValue("$e", secret[^4..]); cmd.ExecuteNonQuery();
            return new(id, label, secret);
        }
        finally { CryptographicOperations.ZeroMemory(hash); }
    }

    /// <summary>Sleutel die alleen dit ene lokale bestand opent; een eerdere van deze gebruiker voor hetzelfde bestand vervalt.</summary>
    public ApiSleutelEenmalig VervangLokaleSleutel(long gebruikerId, string soort, string pad)
    {
        var scope = ApiToegang.LokaalScope(soort, pad);
        using (var c = Open()) using (var cmd = c.CreateCommand())
        {
            cmd.CommandText = "UPDATE api_sleutels SET ingetrokken=$n WHERE gebruiker_id=$u AND scope=$s AND ingetrokken IS NULL";
            cmd.Parameters.AddWithValue("$n", Nu()); cmd.Parameters.AddWithValue("$u", gebruikerId); cmd.Parameters.AddWithValue("$s", scope); cmd.ExecuteNonQuery();
        }
        return NieuweApiSleutel(gebruikerId, "Lokaal bestand", scope);
    }

    /// <summary>Nieuwe sleutel onder dezelfde naam, weer het volle aantal dagen geldig. De oude werkt meteen niet meer.</summary>
    public ApiSleutelEenmalig? VernieuwApiSleutel(long gebruikerId, string id)
    {
        using var c = Open(); using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT naam,geldig_dagen FROM api_sleutels WHERE id=$id AND gebruiker_id=$u AND ingetrokken IS NULL AND scope='api'";
        cmd.Parameters.AddWithValue("$id", id); cmd.Parameters.AddWithValue("$u", gebruikerId);
        string naam; long? dagen;
        using (var r = cmd.ExecuteReader())
        {
            if (!r.Read()) return null;
            naam = r.GetString(0); dagen = r.IsDBNull(1) ? null : r.GetInt64(1);
        }
        var secret = NieuwToken(); var hash = HashToken(secret);
        try
        {
            cmd.CommandText = "UPDATE api_sleutels SET hash=$h,einde=$e,aangemaakt=$nu,verloopt=$v WHERE id=$id AND gebruiker_id=$u";
            cmd.Parameters.AddWithValue("$h", hash); cmd.Parameters.AddWithValue("$e", secret[^4..]);
            cmd.Parameters.AddWithValue("$nu", Nu()); cmd.Parameters.AddWithValue("$v", Verloopt(dagen)); cmd.ExecuteNonQuery();
            return new(id, naam, secret);
        }
        finally { CryptographicOperations.ZeroMemory(hash); }
    }

    public List<ApiSleutelInfo> LijstSleutels(long gebruikerId)
    {
        using var c = Open(); using var cmd = c.CreateCommand();
        cmd.CommandText = "SELECT id,naam,aangemaakt,verloopt,einde FROM api_sleutels WHERE gebruiker_id=$u AND ingetrokken IS NULL AND scope='api' ORDER BY aangemaakt DESC";
        cmd.Parameters.AddWithValue("$u", gebruikerId); using var r = cmd.ExecuteReader(); var lijst = new List<ApiSleutelInfo>();
        while (r.Read()) lijst.Add(new(r.GetString(0), r.GetString(1), Moment(r.GetInt64(2)),
            r.IsDBNull(3) ? null : Moment(r.GetInt64(3)), r.IsDBNull(4) ? null : r.GetString(4)));
        return lijst;
    }

    public bool TrekSleutelIn(long gebruikerId, string id)
    {
        using var c = Open(); using var cmd = c.CreateCommand();
        cmd.CommandText = "UPDATE api_sleutels SET ingetrokken=$n WHERE id=$id AND gebruiker_id=$u AND ingetrokken IS NULL";
        cmd.Parameters.AddWithValue("$n", Nu()); cmd.Parameters.AddWithValue("$id", id); cmd.Parameters.AddWithValue("$u", gebruikerId);
        return cmd.ExecuteNonQuery() > 0;
    }
}
