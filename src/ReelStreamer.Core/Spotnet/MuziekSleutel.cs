using System.Text.RegularExpressions;

namespace ReelStreamer.Core.Spotnet;

/// <summary>
/// Albumnaam zonder wat alleen over de uitgave gaat (formaat, bitrate, remaster, releasegroep, "op verzoek").
/// Jaartallen blijven staan: series als "A State Of Trance Ibiza (2015)" en "(2016)" zijn verschillende albums.
/// </summary>
internal static partial class MuziekSleutel
{
    private const string Formaat = @"(?:mp3|flac|aac|alac|wav|wma|aiff|ape|dts(?:[ -]?hd)?|opus|ogg|m4a|lossless|hi[ -]?res|sacd|\d{2,3}\s?kbps|\d{2,3}\s?bit|\d{2,3}(?:\.\d)?\s?khz)";

    [GeneratedRegex(@"-(?:web|cd|vinyl)?-?(?:19|20)\d\d-[a-z0-9]{2,8}(?:[ _]int)?\s*$|-(?:gp|enrich)(?:-flac)?\s*$", RegexOptions.IgnoreCase)]
    private static partial Regex Releasegroep();

    [GeneratedRegex(@"[\[(][^\])]*(?:" + Formaat + @"|remaster|verzoek|nieuwe single|web single)[^\])]*[\])]", RegexOptions.IgnoreCase)]
    private static partial Regex TussenHaakjes();

    [GeneratedRegex(@"\b(?:16|24)[ -](?:44(?:\.1)?|48|88(?:\.2)?|96|176(?:\.4)?|192)\b")]
    private static partial Regex Bemonstering();

    [GeneratedRegex(@"\b(?:in )?" + Formaat + @"\b|\bremaster(?:ed)?\b|\*hra\*|\(\s*ov\s*\)|\bop (?:speciaal )?verzoek\w*", RegexOptions.IgnoreCase)]
    private static partial Regex Uitgave();

    public static string? Van(string titel)
    {
        var s = Releasegroep().Replace(titel, " ");
        s = TussenHaakjes().Replace(s, " ");
        s = Bemonstering().Replace(s, " ");
        var album = ReleaseNaam.Normaal(Uitgave().Replace(s, " "));
        return album.Length >= 4 ? "muziek|" + album : null;
    }
}
