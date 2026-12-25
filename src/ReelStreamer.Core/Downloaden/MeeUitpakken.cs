using System.Globalization;
using System.Text.RegularExpressions;
using ReelStreamer.Core.Nzb;

namespace ReelStreamer.Core.Downloaden;

/// <summary>Pakt een RAR in delen uit terwijl hij binnenkomt. Lukt dat niet, dan gaat de download zoals altijd.</summary>
internal sealed partial class MeeUitpakken
{
    private readonly IReadOnlyList<NzbBestand> delen;
    private readonly TaskCompletionSource<bool>[] binnen;

    private MeeUitpakken(IReadOnlyList<NzbBestand> delen)
    {
        this.delen = delen;
        binnen = delen.Select(_ => new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously)).ToArray();
    }

    public GroeiendeVideo? Video { get; private set; }
    public string? Wachtwoord { get; private set; }

    /// <summary>null = geen RAR in delen, dus niets te winnen.</summary>
    public static MeeUitpakken? Voor(IEnumerable<NzbBestand> bestanden) => Delen(bestanden) is { Count: > 1 } d ? new(d) : null;

    /// <summary>De delen van het eerste archief op volgorde: x.part1.rar, x.part2.rar… of x.rar, x.r00, x.r01….</summary>
    internal static List<NzbBestand> Delen(IEnumerable<NzbBestand> bestanden)
    {
        var lijst = bestanden.ToList();
        if (DownloadBeheer.EersteArchief(lijst) is not { } eerste || Deel(eerste.Bestandsnaam) is not { } begin) return [];
        return lijst.Select(b => (b, d: Deel(b.Bestandsnaam)))
            .Where(x => x.d is { } d && d.Nieuw == begin.Nieuw && string.Equals(d.Naam, begin.Naam, StringComparison.OrdinalIgnoreCase))
            .OrderBy(x => x.d!.Value.Nr).Select(x => x.b).ToList();
    }

    private static (string Naam, bool Nieuw, int Nr)? Deel(string naam)
    {
        if (NieuwDeel().Match(naam) is { Success: true } n) return (n.Groups[1].Value, true, int.Parse(n.Groups[2].Value, CultureInfo.InvariantCulture));
        if (OudDeel().Match(naam) is not { Success: true } o) return null;
        return (o.Groups[1].Value, false, o.Groups[2].Success ? 1 + (char.ToLowerInvariant(o.Groups[2].Value[0]) - 'r') * 100 + int.Parse(o.Groups[3].Value, CultureInfo.InvariantCulture) : 0);
    }

    /// <summary>De delen eerst en op volgorde, dan de rest: zo kan het uitpakken het vroegst beginnen.</summary>
    public IReadOnlyList<NzbBestand> Volgorde(IReadOnlyList<NzbBestand> alles) => [.. delen, .. alles.Except(delen, ReferenceEqualityComparer.Instance).Cast<NzbBestand>()];

    public void Binnen(NzbBestand bestand, bool heel)
    {
        for (var i = 0; i < delen.Count; i++) if (ReferenceEquals(delen[i], bestand)) binnen[i].TrySetResult(heel);
    }

    /// <summary>Er komt niets meer: wie nog op een deel wacht, stopt.</summary>
    public void Stop() { foreach (var b in binnen) b.TrySetResult(false); }

    private Task<bool> DeelAsync(int nr) => nr < binnen.Length ? binnen[nr].Task : Task.FromResult(false);

    /// <summary>true = de film staat compleet in <paramref name="doel"/> (en bij <paramref name="alles"/> ook de rest).</summary>
    public async Task<bool> VoerUitAsync(IMeeUitpakker unrar, Func<NzbBestand, string> pad, string doel, IReadOnlyList<string> wachtwoorden, bool alles, CancellationToken ct)
    {
        try
        {
            if (!await DeelAsync(0).WaitAsync(ct).ConfigureAwait(false)) return false;
            var eerste = pad(delen[0]);
            ArchiefVideo? film = null;
            foreach (var ww in wachtwoorden.Count == 0 ? [null] : wachtwoorden.Cast<string?>())
            {
                (var uitslag, film) = await unrar.LeesAsync(eerste, ww, ct).ConfigureAwait(false);
                if (uitslag == UitpakUitslag.WachtwoordFout) continue;
                Wachtwoord = ww;
                break;
            }
            if (film is null) return false;
            var gebruikt = Wachtwoord;
            if (!film.Versleuteld) Wachtwoord = null;             // alleen onthouden als het echt nodig was

            Directory.CreateDirectory(doel);
            var video = new GroeiendeVideo(Path.Combine(doel, DownloadBeheer.Veilig(film.Naam)), film.Grootte);
            var gelukt = false;
            try
            {
                await using var naar = new MeeschrijfStream(video);
                Video = video;
                gelukt = await unrar.PakVideoUitAsync(eerste, film, gebruikt, DeelAsync, naar, ct).ConfigureAwait(false) && video.Geschreven == film.Grootte;
            }
            finally { video.Afgerond(gelukt); }
            return gelukt && (!alles || await unrar.PakRestUitAsync(eerste, film, gebruikt, doel, ct).ConfigureAwait(false));
        }
        catch (Exception e) when (e is IOException or InvalidDataException or UnauthorizedAccessException or System.ComponentModel.Win32Exception) { return false; }
    }

    [GeneratedRegex(@"^(.*)\.part(\d{1,5})\.rar$", RegexOptions.IgnoreCase)] private static partial Regex NieuwDeel();
    [GeneratedRegex(@"^(.*)\.(?:rar|([r-z])(\d\d))$", RegexOptions.IgnoreCase)] private static partial Regex OudDeel();
}
