using System.Diagnostics;
using System.Security.Cryptography;
using System.Text;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Win32;
using ReelStreamer.Core.Instellingen;

namespace ReelStreamer.Server;

/// <summary>Haalt de gepinde Windows-binary op en beheert een lokale Meilisearch naast de MSI-server.</summary>
public sealed class LokaleMeilisearchWorker(InstellingenOpslag instellingen, string dataMap, ILogger<LokaleMeilisearchWorker> logger) : BackgroundService
{
    public const string Url = "http://127.0.0.1:7700";
    private const string Versie = "v1.60.1";
    private const string Sha256 = "86ce09b09df50a0705bf4872c7c09e554122af1f2b9d0ff3ccbd92370ae6e2b3";
    private static readonly HttpClient Downloader = new() { Timeout = Timeout.InfiniteTimeSpan };
    private readonly string meiliMap = Path.Combine(dataMap, "meilisearch");
    private readonly string dataPad = Path.Combine(dataMap, "meilisearch-data");
    private readonly string binaryPad = Path.Combine(dataMap, "meilisearch", "meilisearch.exe");
    private readonly string versiePad = Path.Combine(dataMap, "meilisearch", "version.txt");
    private readonly string sleutelPad = Path.Combine(dataMap, "meilisearch-master.key");
    private readonly object sleutelSlot = new();
    private readonly bool beheerdDoorMsi = IsMsiInstallatie();
    private Process? proces;
    private string? actieveSleutel;

    public bool Beschikbaar => beheerdDoorMsi && OperatingSystem.IsWindows();

    public bool LokaalActief
    {
        get
        {
            if (!Beschikbaar) return false;
            var omgevingsUrl = Environment.GetEnvironmentVariable("MEILI_URL");
            if (!string.IsNullOrWhiteSpace(omgevingsUrl)) return IsLokaleUrl(omgevingsUrl);
            var meili = instellingen.LeesInstellingen().Meilisearch;
            return meili is null || meili.Aan && IsLokaleUrl(meili.Url);
        }
    }

    public string? ApiSleutel => LokaalActief
        ? Environment.GetEnvironmentVariable("MEILI_MASTER_KEY") ?? instellingen.LeesGeheimen().MeilisearchApiSleutel ?? LeesOfMaakSleutel()
        : null;

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        if (!Beschikbaar) return;
        try
        {
            while (!stoppingToken.IsCancellationRequested)
            {
                try
                {
                    if (!LokaalActief)
                    {
                        await StopProcesAsync().ConfigureAwait(false);
                        actieveSleutel = null;
                    }
                    else
                    {
                        var sleutel = ApiSleutel!;
                        if (!ProcesDraait() || !string.Equals(actieveSleutel, sleutel, StringComparison.Ordinal))
                        {
                            await StopProcesAsync().ConfigureAwait(false);
                            await ZorgVoorBinaryAsync(stoppingToken).ConfigureAwait(false);
                            StartProces(sleutel);
                            actieveSleutel = sleutel;
                        }
                    }
                }
                catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { break; }
                catch (OperationCanceledException e)
                {
                    logger.LogWarning(e, "De Meilisearch-download duurde te lang; de download wordt opnieuw geprobeerd.");
                    await StopProcesAsync().ConfigureAwait(false);
                    actieveSleutel = null;
                }
                catch (Exception e) when (e is HttpRequestException or IOException or InvalidDataException or UnauthorizedAccessException or InvalidOperationException or System.ComponentModel.Win32Exception)
                {
                    logger.LogWarning(e, "De lokale Meilisearch kon niet worden gestart; ReelStreamer blijft de lokale zoekindex gebruiken.");
                    await StopProcesAsync().ConfigureAwait(false);
                    actieveSleutel = null;
                }
                await Task.Delay(TimeSpan.FromSeconds(5), stoppingToken).ConfigureAwait(false);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested) { }
        finally { await StopProcesAsync().ConfigureAwait(false); }
    }

    private static bool IsMsiInstallatie()
    {
        if (!OperatingSystem.IsWindows()) return false;
        try
        {
            using var sleutel = Registry.LocalMachine.OpenSubKey(@"Software\ReelStreamer", writable: false);
            return Convert.ToInt32(sleutel?.GetValue("LocalMeilisearch") ?? 0) == 1;
        }
        catch (Exception e) when (e is UnauthorizedAccessException or System.Security.SecurityException) { return false; }
    }

    private static bool IsLokaleUrl(string url) =>
        Uri.TryCreate(url, UriKind.Absolute, out var uri) &&
        uri.Scheme == Uri.UriSchemeHttp &&
        uri.Port == 7700 &&
        (uri.Host.Equals("127.0.0.1", StringComparison.OrdinalIgnoreCase) || uri.Host.Equals("localhost", StringComparison.OrdinalIgnoreCase));

    private string LeesOfMaakSleutel()
    {
        lock (sleutelSlot)
        {
            if (File.Exists(sleutelPad)) return File.ReadAllText(sleutelPad, Encoding.UTF8).Trim();
            Directory.CreateDirectory(dataMap);
            var nieuw = Convert.ToBase64String(RandomNumberGenerator.GetBytes(32));
            try
            {
                using var bestand = new FileStream(sleutelPad, new FileStreamOptions
                {
                    Mode = FileMode.CreateNew,
                    Access = FileAccess.Write,
                    Share = FileShare.None
                });
                var bytes = Encoding.UTF8.GetBytes(nieuw);
                bestand.Write(bytes);
                bestand.Flush(flushToDisk: true);
                return nieuw;
            }
            catch (IOException) when (File.Exists(sleutelPad))
            {
                return File.ReadAllText(sleutelPad, Encoding.UTF8).Trim();
            }
        }
    }

    private async Task ZorgVoorBinaryAsync(CancellationToken ct)
    {
        if (File.Exists(binaryPad) && File.Exists(versiePad) &&
            string.Equals(await File.ReadAllTextAsync(versiePad, ct).ConfigureAwait(false), Versie, StringComparison.Ordinal)) return;

        Directory.CreateDirectory(meiliMap);
        Directory.CreateDirectory(dataPad);
        var tijdelijk = binaryPad + ".nieuw";
        try
        {
            logger.LogInformation("Meilisearch {Versie} wordt voor de Windows-installatie gedownload", Versie);
            using var timeout = CancellationTokenSource.CreateLinkedTokenSource(ct);
            timeout.CancelAfter(TimeSpan.FromMinutes(45));
            using var response = await Downloader.GetAsync(
                $"https://github.com/meilisearch/meilisearch/releases/download/{Versie}/meilisearch-windows-amd64.exe",
                HttpCompletionOption.ResponseHeadersRead, timeout.Token).ConfigureAwait(false);
            response.EnsureSuccessStatusCode();
            await using (var bron = await response.Content.ReadAsStreamAsync(timeout.Token).ConfigureAwait(false))
            await using (var doel = new FileStream(tijdelijk, new FileStreamOptions
            {
                Mode = FileMode.Create,
                Access = FileAccess.Write,
                Share = FileShare.None,
                BufferSize = 128 * 1024,
                Options = FileOptions.Asynchronous | FileOptions.WriteThrough
            }))
            {
                await bron.CopyToAsync(doel, timeout.Token).ConfigureAwait(false);
                await doel.FlushAsync(timeout.Token).ConfigureAwait(false);
                doel.Flush(flushToDisk: true);
            }

            await using var controle = File.OpenRead(tijdelijk);
            var hash = Convert.ToHexString(await SHA256.HashDataAsync(controle, timeout.Token).ConfigureAwait(false)).ToLowerInvariant();
            if (!string.Equals(hash, Sha256, StringComparison.Ordinal)) throw new InvalidDataException("De Meilisearch-download heeft niet de verwachte SHA-256-controle.");
            File.Move(tijdelijk, binaryPad, overwrite: true);
            await File.WriteAllTextAsync(versiePad, Versie, Encoding.UTF8, timeout.Token).ConfigureAwait(false);
            logger.LogInformation("Meilisearch {Versie} is gedownload en gecontroleerd", Versie);
        }
        finally
        {
            if (File.Exists(tijdelijk)) File.Delete(tijdelijk);
        }
    }

    private void StartProces(string sleutel)
    {
        var start = new ProcessStartInfo(binaryPad)
        {
            UseShellExecute = false,
            CreateNoWindow = true,
            RedirectStandardOutput = true,
            RedirectStandardError = true,
            WorkingDirectory = meiliMap
        };
        start.Environment["MEILI_ENV"] = "production";
        start.Environment["MEILI_MASTER_KEY"] = sleutel;
        start.Environment["MEILI_HTTP_ADDR"] = "127.0.0.1:7700";
        start.Environment["MEILI_DB_PATH"] = dataPad;
        start.Environment["MEILI_NO_ANALYTICS"] = "true";
        proces = Process.Start(start) ?? throw new InvalidOperationException("Windows kon de lokale Meilisearch niet starten.");
        proces.OutputDataReceived += (_, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) logger.LogDebug("Lokale Meilisearch: {Regel}", e.Data); };
        proces.ErrorDataReceived += (_, e) => { if (!string.IsNullOrWhiteSpace(e.Data)) logger.LogWarning("Lokale Meilisearch: {Regel}", e.Data); };
        proces.BeginOutputReadLine();
        proces.BeginErrorReadLine();
        logger.LogInformation("Lokale Meilisearch wordt gestart op {Url}", Url);
    }

    private bool ProcesDraait()
    {
        var huidig = proces;
        if (huidig is null) return false;
        try
        {
            if (!huidig.HasExited) return true;
            logger.LogWarning("Lokale Meilisearch stopte met afsluitcode {Afsluitcode}", huidig.ExitCode);
        }
        catch (InvalidOperationException) { }
        huidig.Dispose();
        proces = null;
        return false;
    }

    private async Task StopProcesAsync()
    {
        var oud = proces;
        proces = null;
        if (oud is null) return;
        try
        {
            if (!oud.HasExited)
            {
                oud.Kill(entireProcessTree: true);
                await oud.WaitForExitAsync().ConfigureAwait(false);
                logger.LogInformation("Lokale Meilisearch is gestopt");
            }
        }
        catch (Exception e) when (e is InvalidOperationException or System.ComponentModel.Win32Exception) { }
        finally { oud.Dispose(); }
    }
}
