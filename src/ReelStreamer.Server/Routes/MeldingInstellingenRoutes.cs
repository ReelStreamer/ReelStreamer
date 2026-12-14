using System.Text.Json;
using System.Text.Json.Serialization;
using System.Diagnostics;
using System.Net;
using ReelStreamer.Core.Downloaden;
using ReelStreamer.Core.Instellingen;
using ReelStreamer.Core.Nntp;
using ReelStreamer.Core.Nzb;
using ReelStreamer.Core.Plugins;
using ReelStreamer.Core.Rar;
using ReelStreamer.Core.Spotnet;
using ReelStreamer.Core.Streamen;
using ReelStreamer.Core.Metadata;
using ReelStreamer.Server;

namespace ReelStreamer.Server;

internal static class MeldingInstellingenRoutes
{
    public static void MapMeldingInstellingenRoutes(this WebApplication app)
    {
        // Releasekeuze (5.1): voorkeuren en de beste versie van een groep.
        app.MapGet("/api/instellingen/wensen-meldingen", (InstellingenOpslag opslag) =>
        {
            var i = opslag.LeesInstellingen().WensMeldingenOfStandaard; var g = opslag.LeesGeheimen();
            return Results.Ok(new WensMeldingenClient(new(i.EmailAan, i.Host, i.Poort, i.Gebruiker, i.Afzender, i.Geadresseerde, i.Tls, !string.IsNullOrEmpty(g.SmtpWachtwoord)), new(i.TelegramAan, !string.IsNullOrEmpty(g.TelegramBotToken), !string.IsNullOrEmpty(g.TelegramChatId))));
        });
        app.MapPut("/api/instellingen/wensen-meldingen", (WensMeldingenWijziging w, InstellingenOpslag opslag) =>
        {
            if (w.Email.Poort is < 1 or > 65535 || w.Email.Host is null || w.Email.Host.Length > 255 || w.Email.Gebruiker?.Length > 255 || w.Email.Afzender?.Length > 320 || w.Email.Geadresseerde?.Length > 320 || w.SmtpWachtwoord?.Length > 4096 || w.TelegramBotToken?.Length > 512 || w.TelegramChatId?.Length > 128)
                return Results.BadRequest(new Melding("Een of meer meldingsinstellingen zijn ongeldig."));
            if (w.Email.Aan && (string.IsNullOrWhiteSpace(w.Email.Host) || !System.Net.Mail.MailAddress.TryCreate(w.Email.Afzender, out _) || !System.Net.Mail.MailAddress.TryCreate(w.Email.Geadresseerde, out _)))
                return Results.BadRequest(new Melding("Voor e-mail zijn host, afzender en ontvanger nodig."));
            var oud = opslag.LeesGeheimen();
            var nieuw = oud with { SmtpWachtwoord = w.WisSmtpWachtwoord ? null : string.IsNullOrEmpty(w.SmtpWachtwoord) ? oud.SmtpWachtwoord : w.SmtpWachtwoord,
                TelegramBotToken = w.WisTelegramGegevens ? null : string.IsNullOrEmpty(w.TelegramBotToken) ? oud.TelegramBotToken : w.TelegramBotToken,
                TelegramChatId = w.WisTelegramGegevens ? null : string.IsNullOrEmpty(w.TelegramChatId) ? oud.TelegramChatId : w.TelegramChatId };
            if (w.Telegram.Aan && (string.IsNullOrEmpty(nieuw.TelegramBotToken) || string.IsNullOrEmpty(nieuw.TelegramChatId))) return Results.BadRequest(new Melding("Voor Telegram zijn bot-token en chat-id nodig."));
            opslag.Bewaar(opslag.LeesInstellingen() with { WensMeldingen = new WensMeldingenInstellingen(w.Email.Aan, w.Email.Host, w.Email.Poort, w.Email.Gebruiker, w.Email.Afzender, w.Email.Geadresseerde, w.Email.Tls, w.Telegram.Aan) }, nieuw);
            return Results.NoContent();
        });
        app.MapPost("/api/instellingen/wensen-meldingen/test", async (WensMeldingTest v, InstellingenOpslag opslag, IWensMeldingenVerzender verzender, CancellationToken ct) =>
        {
            if (v.Kanaal is not ("email" or "telegram")) return Results.BadRequest(new Melding("Kies email of telegram."));
            var i = opslag.LeesInstellingen().WensMeldingenOfStandaard; var g = opslag.LeesGeheimen();
            if (v.Kanaal == "email" && (!i.EmailAan || string.IsNullOrEmpty(i.Afzender) || string.IsNullOrEmpty(i.Geadresseerde))) return Results.Conflict(new Melding("E-mail is uit of niet volledig ingesteld."));
            if (v.Kanaal == "telegram" && (!i.TelegramAan || string.IsNullOrEmpty(g.TelegramBotToken) || string.IsNullOrEmpty(g.TelegramChatId))) return Results.Conflict(new Melding("Telegram is uit of niet volledig ingesteld."));
            return await verzender.VerstuurAsync(v.Kanaal, "ReelStreamer testmelding", "De meldingsverbinding werkt.", ct) ? Results.Ok(new Melding("Testmelding verzonden.")) : Results.Json(new Melding("Testmelding kon niet worden verzonden."), ServerJson.Default.Melding, statusCode: 502);
        });
    }
}
