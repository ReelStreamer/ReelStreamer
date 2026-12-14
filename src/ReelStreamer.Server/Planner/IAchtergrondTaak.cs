namespace ReelStreamer.Server;

/// <summary>Eén soort werk dat op de achtergrond herhaald wordt.</summary>
public interface IAchtergrondTaak
{
    string Id { get; }
    string Naam { get; }

    /// <summary>Werkt een wachtrij af in pakketjes: zolang een ronde iets doet, volgt meteen de volgende.</summary>
    bool InPakketjes => false;

    /// <summary>Wachttijd tot de volgende keer (bij pakketjes: als de wachtrij leeg is).</summary>
    TimeSpan Pauze => TimeSpan.FromMinutes(5);

    /// <summary>Hoeveel er nog te doen is; null als dat niet te zeggen is.</summary>
    long? TeGaan => null;

    /// <summary>Geeft terug hoeveel er gedaan is. Handmatig = met de knop gestart, dan gelden de eigen wachtregels niet.</summary>
    Task<int> RondeAsync(bool handmatig, CancellationToken ct);
}
