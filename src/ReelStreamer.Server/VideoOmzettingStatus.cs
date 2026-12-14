namespace ReelStreamer.Server;

/// <summary>De laatst gekozen videoroute. Bevat alleen codecmetadata, geen streamadressen of sleutels.</summary>
public sealed class VideoOmzettingStatus
{
    private readonly object slot = new();
    private string? bericht;
    private DateTimeOffset? wanneer;

    public VideoOmzettingStatusSnapshot Lees()
    {
        lock (slot) return new(bericht, wanneer);
    }

    public void Bewaar(string waarde)
    {
        lock (slot)
        {
            bericht = waarde;
            wanneer = DateTimeOffset.UtcNow;
        }
    }
}

public sealed record VideoOmzettingStatusSnapshot(string? Bericht, DateTimeOffset? Wanneer);
