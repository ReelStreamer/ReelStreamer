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

public sealed record Gezondheid(string Status, string Versie);
public sealed record DownloadItem(string Id, string? Spot, string Titel, long Bytes, DateTimeOffset Datum, DownloadStatus Status, List<DownloadBestand> Bestanden);
public sealed record DownloadOverzicht(long Vrij, List<DownloadItem> Items);
/// <summary>Foutmelding voor de client; <c>wachtwoordNodig</c> = vraag de gebruiker om een (ander) wachtwoord.</summary>
public sealed record PluginWachtwoord(string? Wachtwoord);
public sealed record AanmeldVerzoek(string? Naam, string? Wachtwoord);
public sealed record AccountModusWijziging(string? Modus, string? Naam = null, string? Wachtwoord = null, string? Bevestiging = null, string? Instelcode = null);
public sealed record EersteGebruikerVerzoek(string? Naam, string? Wachtwoord, string? Instelcode, JsonElement? Weergave = null);
public sealed record InstallatieStatus(bool Nodig, bool AccountsAan, bool HeeftGebruikers = false, bool AccountsVereist = false);
public sealed record PluginStatusWijziging(bool Ingeschakeld);
public sealed record KernNzb(string Id, string Naam);
public sealed record KernStreamAdres(string Url);
public sealed record PluginActieClient(string Plugin, string Id, string Label, string Icoon, string Bij, IReadOnlyList<int>? Categorieen, string Rol);
public sealed record ActieVerzoek(string? MessageId, string? NzbId);
public sealed record ActieAntwoord(string Melding);
public sealed record PluginImport(string? Wachtwoord, string? Bestand, string[]? PluginDoelen = null);
public sealed record TestInrichtingImport(string? Bestand);
public sealed record MovieHashAntwoord(string Hash, long Grootte);
public sealed record OndertitelAanbod(string Id, string Bron, string? Bestand, string? Taal, string Label, string Url);
public sealed record Melding(string melding, bool WachtwoordNodig = false);
public sealed record WensMeldingenEmailWijziging(bool Aan, string Host, int Poort, string? Gebruiker, string? Afzender, string? Geadresseerde, bool Tls);
public sealed record WensMeldingenTelegramWijziging(bool Aan);
public sealed record WensMeldingenWijziging(WensMeldingenEmailWijziging Email, WensMeldingenTelegramWijziging Telegram, string? SmtpWachtwoord = null, string? TelegramBotToken = null, string? TelegramChatId = null, bool WisSmtpWachtwoord = false, bool WisTelegramGegevens = false);
public sealed record WensEmailClient(bool Aan, string Host, int Poort, string? Gebruiker, string? Afzender, string? Geadresseerde, bool Tls, bool SleutelIngesteld);
public sealed record WensTelegramClient(bool Aan, bool BotTokenIngesteld, bool ChatIdIngesteld);
public sealed record WensMeldingenClient(WensEmailClient Email, WensTelegramClient Telegram);
public sealed record WensMeldingTest(string Kanaal);
public sealed record NzbBestandInfo(string Naam, long Grootte, int Segmenten, int Ontbrekend);
/// <summary><c>Wachtwoord</c> = de NZB bevat een wachtwoord (de waarde zelf wordt niet teruggestuurd).</summary>
/// <summary>507: download past niet; <c>Alternatief</c> = beste andere versie die wel past (of null).</summary>
public sealed record GeenRuimte(string Melding, long Nodig, long Vrij, SpotRij? Alternatief);
public sealed record BeschikbaarheidDto(string NzbId, int Getest, int Ontbrekend, double Percentage, bool Compleet, DateTimeOffset Wanneer, SpotRij? Alternatief, string Titel)
{
    /// <summary>Alternatief alleen bij gaten: de beste andere versie uit dezelfde groep volgens de releasevoorkeur.</summary>
    public static BeschikbaarheidDto Van(ReelStreamer.Core.Controle.Uitslag u, SpotIndex index, InstellingenOpslag opslag)
    {
        SpotRij? alt = null;
        if (!u.Compleet && index.SpotVanNzb(u.NzbId) is { } spot && index.GroepVan(spot) is { } groep)
            alt = ReleaseKeuze.Kies(index.Zoek(new SpotZoekVraag(Groep: groep, PerPagina: 200)).Spots.Where(s => s.MessageId != spot),
                opslag.LeesInstellingen().ReleaseOfStandaard);
        var titel = index.SpotVanNzb(u.NzbId) is { } s ? index.TitelVan(s)?.Titel ?? "" : "";
        return new(u.NzbId, u.Getest, u.Ontbrekend, u.Percentage, u.Compleet, u.Wanneer, alt, titel);
    }
}
public sealed record BibliotheekVerzoek(string? NzbId);
public sealed record BibliotheekHerstel(int Bijgewerkt);
public sealed record MetadataDto(bool Aan, string Taal, bool SleutelIngesteld, bool CijferSleutelIngesteld = false,bool SteamSleutelIngesteld=false);
public sealed record MetadataWijziging(bool Aan, string? Taal, string? Sleutel, string? CijferSleutel = null,string? SteamSleutel=null);
public sealed record SteamSleutelStatus(bool Ingesteld);
public sealed record SteamSleutelWijziging(string? Sleutel);
public sealed record MetadataTestVerzoek(string? Sleutel);
public sealed record BlacklistDto(string Url, int Aantal, DateTimeOffset? Bijgewerkt);
public sealed record BlacklistWijziging(string? Url);
public sealed record SabnzbdDto(string Url, bool SleutelIngesteld, bool Aan);
public sealed record DownloadMapDto(string Map, bool EigenMap, string StandaardMap);
public sealed record DownloadMapWijziging(string? Map, bool Wissen = false);
public sealed record ServerUpdatesDto(bool Automatisch, ServerUpdateStatus Status);
public sealed record ServerUpdatesWijziging(bool Automatisch);
public sealed record UpdateVerzoek(string Tag, string Bestand);
public sealed record ServerMappenDto(string? Huidig, string? Boven, string[] Mappen);
public sealed record SabnzbdWijziging(string? Url, string? ApiSleutel, bool SleutelWissen = false, bool? Aan = null);
public sealed record SabnzbdPluginInstellingen(string Url, string ApiSleutel, string Categorie);
public sealed record InfoVerzoek(List<string>? Ids);
public sealed record ArchiefInhoud(IReadOnlyList<RarNaam> Bestanden);
public sealed record SpotExtra(ReelStreamer.Core.Metadata.Persoon[] Regie, ReelStreamer.Core.Metadata.Persoon[] Cast, List<ReelStreamer.Core.Metadata.EigenSpot> Verwant);
public sealed record SpotInfo(string MessageId, ReelStreamer.Core.Metadata.FilmInfo? Info);
public sealed record WachtwoordVerzoek(string? Wachtwoord);
public sealed record BlokkeerVerzoek(string? SpotterId, string? Poster, string? Reden);
public sealed record NzbInfo(string Id, IReadOnlyList<NzbBestandInfo> Bestanden, string? Video, bool Wachtwoord = false, string? Titel = null)
{
    public static NzbInfo Van(string id, NzbDocument nzb) => new(id,
        nzb.Bestanden.Select(b => new NzbBestandInfo(b.Bestandsnaam, b.TotaleGrootte, b.Segmenten.Count, b.OntbrekendeSegmenten.Count)).ToArray(),
        NzbOpslag.KiesVideo(nzb)?.Bestandsnaam, StreamSessies.WachtwoordUit(nzb) is not null);
}
public sealed record Fouten(Dictionary<string, string> fouten);
public sealed record OnderdeelTelling(int Items,long Bytes);
public sealed record OnderhoudStatus(OnderdeelTelling Spots,ReelStreamer.Core.Spotnet.AfbeeldingCacheInfo Afbeeldingen);
public sealed record OnderhoudWissenVerzoek(IReadOnlyList<string> Onderdelen,string? Bevestiging);
public sealed record OnderhoudWissenAntwoord(IReadOnlyList<string> Gewist,string? Waarschuwing);

internal sealed class TelResponseStream(Stream inner, Action<int>? telLive = null) : Stream
{
    private long bytes;
    public long Bytes => Interlocked.Read(ref bytes);
    public long NeemNieuweBytes() => Interlocked.Exchange(ref bytes, 0);
    public override bool CanRead => inner.CanRead; public override bool CanSeek => inner.CanSeek; public override bool CanWrite => inner.CanWrite;
    public override long Length => inner.Length; public override long Position { get => inner.Position; set => inner.Position=value; }
    public override void Flush()=>inner.Flush(); public override Task FlushAsync(CancellationToken ct)=>inner.FlushAsync(ct);
    private void Tel(int aantal) { Interlocked.Add(ref bytes, aantal); telLive?.Invoke(aantal); }
    public override void Write(byte[] b,int o,int c){inner.Write(b,o,c);Tel(c);}
    public override void Write(ReadOnlySpan<byte> b){inner.Write(b);Tel(b.Length);}
    public override async ValueTask WriteAsync(ReadOnlyMemory<byte> b,CancellationToken ct=default){await inner.WriteAsync(b,ct);Tel(b.Length);}
    public override async Task WriteAsync(byte[] b,int o,int c,CancellationToken ct){await inner.WriteAsync(b.AsMemory(o,c),ct);Tel(c);}
    public override int Read(byte[] b,int o,int c)=>inner.Read(b,o,c); public override int Read(Span<byte>b)=>inner.Read(b);
    public override long Seek(long o,SeekOrigin s)=>inner.Seek(o,s); public override void SetLength(long v)=>inner.SetLength(v);
}

public sealed record VerbindingenDto(string Host, int Poort, bool Ssl, string? Gebruiker, bool WachtwoordIngesteld,
    string Bijnaam,
    int MaxVerbindingen, int SyncVerbindingen, int StreamVerbindingen, int? RetentieJaren)
{
    public static VerbindingenDto Van(VerbindingInstellingen v, bool ww, string bijnaam)
        => new(v.Host, v.Poort, v.Ssl, v.Gebruiker, ww, bijnaam, v.MaxVerbindingen, v.SyncVerbindingen, v.StreamVerbindingen, v.RetentieJaren);
}

/// <summary>Wachtwoord: null = ongewijzigd, "" = wissen.</summary>
public sealed record VerbindingenWijziging(string? Host, int Poort, bool Ssl, string? Gebruiker, string? Wachtwoord,
    int MaxVerbindingen, int SyncVerbindingen, int? RetentieJaren, string? Bijnaam = null)
{
    public VerbindingInstellingen NaarInstellingen()
        => new(Host?.Trim() ?? "", Poort, Ssl, string.IsNullOrWhiteSpace(Gebruiker) ? null : Gebruiker.Trim(), MaxVerbindingen, SyncVerbindingen, RetentieJaren);
    public override string ToString() => $"{Host}:{Poort}";   // nooit het wachtwoord
}
