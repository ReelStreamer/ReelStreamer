namespace ReelStreamer.Core.Downloaden;

public sealed partial class DownloadBeheer
{
    /// <summary>Loopt er nu een download?</summary>
    public bool Bezig => taken.Values.Any(t => t.Status.Fase is not ("klaar" or "fout"));
}
