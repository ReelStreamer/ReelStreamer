using System.Collections.Concurrent;
using System.Text.Json;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Hosting.Server;
using Microsoft.AspNetCore.Hosting.Server.Features;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

/// <summary>Na een herstart hoort de zoekindex te worden bijgevuld; alleen als er veel ontbreekt of op verzoek komt er een nieuwe.</summary>
public sealed class MeilisearchBijvullenTests
{
    private string map = "";
    [SetUp] public void Maak() => map = Directory.CreateTempSubdirectory("meili").FullName;
    [TearDown] public void Weg() { Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools(); Directory.Delete(map, true); }

    /// <summary>Een nep-Meilisearch: onthoudt documenten per index en doet taken pas na een paar vragen af.</summary>
    private sealed class Nep
    {
        public readonly ConcurrentDictionary<string, ConcurrentDictionary<string, byte>> Indexen = new();
        public readonly ConcurrentQueue<string> Log = new();
        private readonly ConcurrentDictionary<long, int> gevraagd = new();
        private long taak;
        private int posts;

        public WebApplication Bouw()
        {
            var b = WebApplication.CreateSlimBuilder();
            b.WebHost.UseUrls("http://127.0.0.1:0");
            var app = b.Build();
            IResult Taak() => Results.Json(new Dictionary<string, long> { ["taskUid"] = Interlocked.Increment(ref taak) });
            app.MapGet("/indexes/{i}/stats", (string i) => Indexen.TryGetValue(i, out var d) ? Results.Json(new Dictionary<string, int> { ["numberOfDocuments"] = d.Count }) : Results.NotFound());
            app.MapGet("/indexes/{i}", (string i) => Indexen.ContainsKey(i) ? Results.Ok() : Results.NotFound());
            app.MapDelete("/indexes/{i}", (string i) => { Log.Enqueue("weg " + i); Indexen.TryRemove(i, out _); return Taak(); });
            app.MapPost("/indexes", (JsonElement e) => { var i = e.GetProperty("uid").GetString()!; Log.Enqueue("nieuw " + i); Indexen[i] = new(); return Taak(); });
            app.MapPatch("/indexes/{i}/settings", (string i) => Taak());
            app.MapPost("/indexes/{i}/documents", (string i, JsonElement e) =>
            {
                if (Interlocked.Increment(ref posts) == 1) return Results.StatusCode(503);           // de eerste keer te druk
                foreach (var d in e.EnumerateArray()) Indexen[i][d.GetProperty("messageId").GetString()!] = 0;
                Log.Enqueue("docs " + i);
                return Taak();
            });
            app.MapPost("/swap-indexes", () => { (Indexen["rs"], Indexen["rs_rebuild"]) = (Indexen["rs_rebuild"], Indexen["rs"]); Log.Enqueue("wissel"); return Taak(); });
            app.MapGet("/tasks/{id}", (long id) => Results.Json(new Dictionary<string, string> { ["status"] = gevraagd.AddOrUpdate(id, 1, (_, n) => n + 1) < 3 ? "processing" : "succeeded" }));
            return app;
        }
    }

    [TestCase(300, false, TestName = "Bijna gelijk: alleen bijvullen")]
    [TestCase(100, true, TestName = "Veel ontbreekt: opnieuw opbouwen")]
    [TestCase(0, true, TestName = "Leeg: opbouwen")]
    public async Task NaHerstart(int alAanwezig, bool herbouw)
    {
        using var index = new SpotIndex(map);
        await index.BewaarAsync("free.pt", 400, [.. Enumerable.Range(1, 302).Select(n =>
            new SpotKop($"{n}@s", $"Film {n} 2020", "", "p", 0, ["a9"], 1000, DateTimeOffset.UtcNow, 7, true, "S"))], []);
        var nep = new Nep();
        nep.Indexen["rs"] = new(Enumerable.Range(1, alAanwezig).Select(n => KeyValuePair.Create($"{n}@s", (byte)0)));
        await using var app = nep.Bouw();
        await app.StartAsync();
        var url = app.Services.GetRequiredService<IServer>().Features.Get<IServerAddressesFeature>()!.Addresses.First();
        var opslag = new InstellingenOpslag(map);
        opslag.Bewaar(Instellingen.Standaard with { Meilisearch = new MeilisearchInstellingen(true, url, "rs") }, new Geheimen());
        using var zoeker = new MeilisearchZoeker(index, opslag, NullLogger<MeilisearchZoeker>.Instance);
        await zoeker.StartAsync(default);
        try
        {
            async Task Klaar()
            {
                for (var i = 0; i < 300 && !zoeker.Status().Status.Contains("beschikbaar"); i++) await Task.Delay(50);
                Assert.That(zoeker.Status().Status, Is.EqualTo("Quicksearch-index beschikbaar"));
                Assert.That(nep.Indexen["rs"], Has.Count.EqualTo(302), "alle spots zijn te vinden");
            }
            await Klaar();
            Assert.That(nep.Log.Contains("wissel"), Is.EqualTo(herbouw));
            if (herbouw) return;
            zoeker.VraagHerindexering();
            await Klaar();
            Assert.That(nep.Log, Does.Contain("wissel"), "op verzoek altijd helemaal opnieuw");
        }
        finally { await zoeker.StopAsync(default); }
    }
}
