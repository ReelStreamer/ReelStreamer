using System.Net;
using System.Net.Http.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Server;

namespace ReelStreamer.Tests;

public class InstellingenAutorisatieTests
{
    [Test]
    public async Task ServerinstellingenZijnAlleenVoorBeheerder()
    {
        var data = Directory.CreateTempSubdirectory("instellingen-auth-").FullName;
        try
        {
            var users = new GebruikersOpslag(data);
            users.EersteGebruiker("beheer", "beheer-test-wachtwoord", IPAddress.Loopback, null, [], new ReleaseVoorkeur());
            users.VoegToe("kijker", "kijker-test-wachtwoord", "gebruiker");
            await using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(b =>
                b.UseSetting("Data", data).UseSetting("SpotSyncMinuten", "0"));
            using var admin = factory.CreateClient();
            using var kijker = factory.CreateClient();
            using var adminLogin = await admin.PostAsJsonAsync("/api/aanmelden", new { naam = "beheer", wachtwoord = "beheer-test-wachtwoord" });
            using var kijkerLogin = await kijker.PostAsJsonAsync("/api/aanmelden", new { naam = "kijker", wachtwoord = "kijker-test-wachtwoord" });
            Assert.Multiple(() =>
            {
                Assert.That(adminLogin.StatusCode, Is.EqualTo(HttpStatusCode.OK));
                Assert.That(kijkerLogin.StatusCode, Is.EqualTo(HttpStatusCode.OK));
            });

            var serverRoutes = new[]
            {
                "/api/instellingen/verbindingen",
                "/api/instellingen/achtergrond",
                "/api/spots/geblokkeerd",
                "/api/wachtwoorden",
                "/api/instellingen/wachtwoorden",
                "/api/instellingen/metadata",
                "/api/instellingen/controle",
                "/api/instellingen/release",
                "/api/instellingen/bibliotheek",
                "/api/instellingen/downloadmap",
                "/api/instellingen/updates",
                "/api/instellingen/sabnzbd",
                "/api/instellingen/meilisearch",
                "/api/instellingen/video-omzetting",
                "/api/instellingen/wensen-meldingen",
                "/api/instellingen/blacklist",
            };
            foreach (var route in serverRoutes)
            {
                using var response = await kijker.GetAsync(route);
                Assert.That(response.StatusCode, Is.EqualTo(HttpStatusCode.Forbidden), route);
            }

            // De eenvoudige serverstatus mag elke gebruiker zien.
            using var gezondheid = await kijker.GetAsync("/api/health");
            Assert.That(gezondheid.StatusCode, Is.EqualTo(HttpStatusCode.OK));

            using var toegestaan = await admin.GetAsync("/api/instellingen/verbindingen");
            Assert.That(toegestaan.StatusCode, Is.EqualTo(HttpStatusCode.OK));
            using var videoStatus = await admin.GetAsync("/api/instellingen/video-omzetting");
            Assert.That(videoStatus.StatusCode, Is.EqualTo(HttpStatusCode.OK));
        }
        finally
        {
            Microsoft.Data.Sqlite.SqliteConnection.ClearAllPools();
            Directory.Delete(data, true);
        }
    }
}
