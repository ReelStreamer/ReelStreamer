using ReelStreamer.PluginSdk;

namespace ReelStreamer.Plugins.LokaleMedia;

public sealed record Voortgang(bool Bezig, int Procent, string Melding);

/// <summary>Eén verplaatsing tegelijk, op de achtergrond (grote bestanden naar een netwerkschijf duren minuten).</summary>
public sealed class Verplaatsing(Kern kern)
{
    private Voortgang stand = new(false, 0, "");
    private int bezet;

    public Voortgang Stand => stand;

    public bool Start(Download download, List<Stap> stappen, string doelmap)
    {
        if (Interlocked.Exchange(ref bezet, 1) != 0) return false;
        stand = new(true, 0, $"Bezig met {download.Titel}…");
        _ = Task.Run(() => VoerUitAsync(download, stappen, doelmap));
        return true;
    }

    private async Task VoerUitAsync(Download download, List<Stap> stappen, string doelmap)
    {
        try
        {
            var totaal = Math.Max(1, stappen.Sum(s => s.Grootte));
            long klaar = 0;
            await kern.PostAsync($"downloads/{download.Id}/bezet");
            foreach (var stap in stappen)
                await Verplaatser.VerplaatsAsync(stap.Bron, stap.Doelmap, n => stand = stand with { Procent = (int)(100 * (klaar += n) / totaal) }, default);
            await kern.PostAsync($"downloads/{download.Id}/opruimen");
            stand = new(false, 100, $"Verplaatst naar {doelmap}.");
        }
        catch (Exception e) when (e is IOException or UnauthorizedAccessException or HttpRequestException)
        {
            stand = new(false, 0, "Verplaatsen mislukt: " + e.Message);
        }
        finally { Interlocked.Exchange(ref bezet, 0); }
    }
}
