using Microsoft.Data.Sqlite;

namespace ReelStreamer.Core.Spotnet;

public sealed partial class SpotIndex
{
    /// <summary>
    /// Gemeten op 649.000 spots: sorteren op titel of grootte binnen een categorie van 3 s naar 2 ms, en alles tellen van
    /// 2,3 s naar 0,3 s. Kost ongeveer 125 MB; de eerste keer opstarten duurt een paar seconden langer.
    /// </summary>
    private static void MaakIndexen(SqliteConnection c) => Voer(c, PakketTabel + """
        CREATE INDEX IF NOT EXISTS spots_cat_titel ON spots(categorie, titel COLLATE NOCASE, datum DESC, id DESC);
        CREATE INDEX IF NOT EXISTS spots_cat_grootte ON spots(categorie, grootte DESC, datum DESC, id DESC);
        CREATE INDEX IF NOT EXISTS spots_telling ON spots(categorie, groep, spotterid, messageid, subcats);
        """);
}
