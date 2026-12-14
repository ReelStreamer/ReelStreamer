using System.Globalization;
using System.Net;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.Data.Sqlite;
using ReelStreamer.Core.Metadata;

namespace ReelStreamer.Server;

/// <summary>MDBList scores cached for one day. The API key is only used in the outbound request.</summary>
public sealed class MdbListRatings : IDisposable
{
    private static readonly TimeSpan Cacheduur=TimeSpan.FromDays(1);
    private readonly string connectie;
    private readonly Func<string?> sleutel;
    private readonly HttpClient http;
    private readonly SemaphoreSlim batchSlot = new(1, 1);
    private DateTimeOffset batchHervatten;
    public MdbListRatings(string map,Func<string?> sleutel,HttpMessageHandler? handler=null)
    {
        this.sleutel=sleutel;http=handler is null?new HttpClient():new HttpClient(handler);http.Timeout=TimeSpan.FromSeconds(12);
        Directory.CreateDirectory(map);connectie=new SqliteConnectionStringBuilder{DataSource=Path.Combine(map,"mdblist.db"),Pooling=false}.ToString();
        using var c=Open();using var cmd=c.CreateCommand();cmd.CommandText="PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS cijfers(soort TEXT NOT NULL,tmdb_id INTEGER NOT NULL,json TEXT NOT NULL,opgehaald INTEGER NOT NULL,PRIMARY KEY(soort,tmdb_id));";cmd.ExecuteNonQuery();
    }
    private SqliteConnection Open(){var c=new SqliteConnection(connectie);c.Open();return c;}

    public async Task<MdbListCijfers> LeesAsync(string soort,long tmdbId,CancellationToken ct=default)
    {
        if(soort is not("film" or "serie")||tmdbId<=0||string.IsNullOrWhiteSpace(sleutel()))return Leeg;
        if(LeesCache(soort,tmdbId) is { } cache)return cache;
        try
        {
            var type=soort=="serie"?"show":"movie";
            var url=$"https://api.mdblist.com/tmdb/{type}/{tmdbId}/?apikey={Uri.EscapeDataString(sleutel()!.Trim())}";
            using var response=await http.GetAsync(url,HttpCompletionOption.ResponseHeadersRead,ct).ConfigureAwait(false);
            if(response.StatusCode!=HttpStatusCode.OK)return Leeg;
            await using var stream=await response.Content.ReadAsStreamAsync(ct).ConfigureAwait(false);
            using var json=await JsonDocument.ParseAsync(stream,cancellationToken:ct).ConfigureAwait(false);
            var ratings=json.RootElement.TryGetProperty("ratings",out var r)&&r.ValueKind==JsonValueKind.Array?r:default;
            var result=Parse(ratings);
            BewaarCache(soort,tmdbId,result);
            return result;
        }
        catch(OperationCanceledException) when(ct.IsCancellationRequested){throw;}
        catch(Exception e) when(e is HttpRequestException or TaskCanceledException or JsonException or IOException){return Leeg;}
    }

    public async Task<Dictionary<(string Soort, long Id), double?>> LeesTomatometerAsync(IEnumerable<FilmInfo> titels, CancellationToken ct)
    {
        var uit = new Dictionary<(string, long), double?>();
        if (string.IsNullOrWhiteSpace(sleutel())) return uit;

        await batchSlot.WaitAsync(ct);
        try
        {
            if (sleutel()?.Trim() is not { Length: > 0 } key) return uit;
            foreach (var groep in titels.Where(f => f.TmdbId > 0 && f.Soort is ("film" or "serie")).GroupBy(f => f.Soort))
            {
                var ontbrekend = new List<long>();
                var cacheSoort = "tomatoes-" + groep.Key;
                foreach (var id in groep.Select(f => f.TmdbId).Distinct())
                {
                    if ((LeesCache(groep.Key, id) ?? LeesCache(cacheSoort, id)) is { } cache)
                        uit[(groep.Key, id)] = cache.Critici;
                    else
                        ontbrekend.Add(id);
                }
                // Tien ids is de gedocumenteerde limiet voor een gewoon MDBList-account.
                foreach (var batch in ontbrekend.Chunk(10))
                {
                    if (DateTimeOffset.UtcNow < batchHervatten) break;
                    var cijfers = await VraagTomatometerAsync(groep.Key, batch, key, ct);
                    if (cijfers is null) break;
                    foreach (var id in batch)
                    {
                        var cijfer = cijfers.GetValueOrDefault(id);
                        BewaarCache(cacheSoort, id, new(null, cijfer, null));
                        uit[(groep.Key, id)] = cijfer;
                    }
                }
            }
            return uit;
        }
        finally { batchSlot.Release(); }
    }

    private async Task<Dictionary<long, double?>?> VraagTomatometerAsync(string soort, long[] ids, string key, CancellationToken ct)
    {
        var type = soort == "serie" ? "show" : "movie";
        var url = $"https://api.mdblist.com/rating/{type}/tomatoes?apikey={Uri.EscapeDataString(key)}";
        var verzoek = new TomatometerVerzoek(ids.Select(id => id.ToString(CultureInfo.InvariantCulture)).ToArray(), "tmdb");
        try
        {
            using var inhoud = System.Net.Http.Json.JsonContent.Create(verzoek, CijfersJson.Default.TomatometerVerzoek);
            using var response = await http.PostAsync(url, inhoud, ct);
            if (response.StatusCode == HttpStatusCode.TooManyRequests)
            {
                var wacht = response.Headers.RetryAfter;
                batchHervatten = wacht?.Date ?? DateTimeOffset.UtcNow + (wacht?.Delta ?? TimeSpan.FromMinutes(5));
            }
            if (!response.IsSuccessStatusCode) return null;
            await using var stream = await response.Content.ReadAsStreamAsync(ct);
            using var json = await JsonDocument.ParseAsync(stream, cancellationToken: ct);
            var rijen = json.RootElement;
            if (rijen.ValueKind == JsonValueKind.Object && rijen.TryGetProperty("ratings", out var ratings))
                rijen = ratings;
            if (rijen.ValueKind != JsonValueKind.Array) return null;
            var uit = new Dictionary<long, double?>();
            foreach (var rij in rijen.EnumerateArray())
            {
                if (Number(rij, "provider_id") is { } id && id > 0 && id < long.MaxValue && id == Math.Truncate(id))
                    uit[(long)id] = Number(rij, "provider_rating") is { } score ? ToPercent(score) : null;
            }
            return uit;
        }
        catch (OperationCanceledException) when (ct.IsCancellationRequested) { throw; }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or JsonException or IOException) { return null; }
    }

    public async Task<bool> TestSleutelAsync(string? kandidaat,CancellationToken ct=default)
    {
        var key=string.IsNullOrWhiteSpace(kandidaat)?sleutel()?.Trim():kandidaat.Trim();
        if(string.IsNullOrEmpty(key))return false;
        try
        {
            using var response=await http.GetAsync($"https://api.mdblist.com/tmdb/movie/550/?apikey={Uri.EscapeDataString(key)}",ct).ConfigureAwait(false);
            return response.StatusCode==HttpStatusCode.OK;
        }
        catch(HttpRequestException){return false;}
        catch(TaskCanceledException) when(!ct.IsCancellationRequested){return false;}
    }

    internal static MdbListCijfers Parse(JsonElement ratings)
    {
        double? imdb=null,critici=null,publiek=null;
        if(ratings.ValueKind!=JsonValueKind.Array)return Leeg;
        foreach(var item in ratings.EnumerateArray())
        {
            var source=Text(item,"source")??Text(item,"name");if(source is null)continue;
            var normalized=source.Trim().ToLowerInvariant().Replace("_","").Replace("-","").Replace(" ","");
            var raw=Number(item,"value")??Number(item,"rating")??Number(item,"score");if(raw is null)continue;
            if(normalized=="imdb")imdb=ToImdb(raw.Value);
            else if(normalized is "tomatoes" or "rottentomatoes" or "tomato")critici=ToPercent(raw.Value);
            else if(normalized is "audience" or "tomatoesaudience" or "rottentomatoesaudience" or "tomatoaudience")publiek=ToPercent(raw.Value);
        }
        return new(imdb,critici,publiek);
    }
    private static string? Text(JsonElement e,string key)=>e.ValueKind==JsonValueKind.Object&&e.TryGetProperty(key,out var v)&&v.ValueKind==JsonValueKind.String?v.GetString():null;
    private static double? Number(JsonElement e,string key)
    {
        if(e.ValueKind!=JsonValueKind.Object||!e.TryGetProperty(key,out var v))return null;
        if(v.ValueKind==JsonValueKind.Number&&v.TryGetDouble(out var n)&&double.IsFinite(n))return n;
        if(v.ValueKind==JsonValueKind.String)
        {
            var s=v.GetString()!.Trim().TrimEnd('%').Trim();if(double.TryParse(s,NumberStyles.Float,CultureInfo.InvariantCulture,out n)&&double.IsFinite(n))return n;
        }
        return null;
    }
    private static double? ToImdb(double v){if(v>10)v/=10;return v is >=0 and <=10?Math.Round(v,1):null;}
    private static double? ToPercent(double v)=>v is >=0 and <=100?Math.Round(v,0):null;
    private static readonly MdbListCijfers Leeg=new(null,null,null);

    private MdbListCijfers? LeesCache(string soort,long id)
    {
        using var c=Open();using var cmd=c.CreateCommand();cmd.CommandText="SELECT json,opgehaald FROM cijfers WHERE soort=$s AND tmdb_id=$i";cmd.Parameters.AddWithValue("$s",soort);cmd.Parameters.AddWithValue("$i",id);using var r=cmd.ExecuteReader();
        if(!r.Read()||DateTimeOffset.UtcNow-DateTimeOffset.FromUnixTimeSeconds(r.GetInt64(1))>=Cacheduur)return null;
        try{return JsonSerializer.Deserialize(r.GetString(0),CijfersJson.Default.MdbListCijfers);}catch(JsonException){return null;}
    }
    private void BewaarCache(string soort,long id,MdbListCijfers value)
    {
        var json=JsonSerializer.Serialize(value,CijfersJson.Default.MdbListCijfers);using var c=Open();using var cmd=c.CreateCommand();cmd.CommandText="INSERT OR REPLACE INTO cijfers(soort,tmdb_id,json,opgehaald) VALUES($s,$i,$j,$n)";cmd.Parameters.AddWithValue("$s",soort);cmd.Parameters.AddWithValue("$i",id);cmd.Parameters.AddWithValue("$j",json);cmd.Parameters.AddWithValue("$n",DateTimeOffset.UtcNow.ToUnixTimeSeconds());cmd.ExecuteNonQuery();
    }
    public void Dispose()
    {
        http.Dispose();
        batchSlot.Dispose();
    }
}

internal sealed record TomatometerVerzoek(string[] Ids, string Provider);

[JsonSourceGenerationOptions(JsonSerializerDefaults.Web)]
[JsonSerializable(typeof(TomatometerVerzoek))]
[JsonSerializable(typeof(MdbListCijfers))]
internal sealed partial class CijfersJson:JsonSerializerContext;
