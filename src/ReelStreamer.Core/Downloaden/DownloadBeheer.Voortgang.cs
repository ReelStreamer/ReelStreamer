namespace ReelStreamer.Core.Downloaden;

public sealed partial class DownloadBeheer
{
    /// <summary>Meet tijdens het uitpakken elke halve seconde hoeveel er al in de doelmap staat.</summary>
    private static async Task<T> MetVoortgangAsync<T>(Task<T> uitpakken, string doel, long totaal, int ontbrekend, Taak taak)
    {
        while (await Task.WhenAny(uitpakken, Task.Delay(500)).ConfigureAwait(false) != uitpakken)
        {
            long nu;
            try { nu = Directory.Exists(doel) ? new DirectoryInfo(doel).EnumerateFiles("*", SearchOption.AllDirectories).Sum(f => f.Length) : 0; }
            catch (IOException) { continue; }                 // uitpakker is net met het bestand bezig
            nu = Math.Min(nu, totaal);
            taak.Status = Voortgang(taak,"uitpakken",nu,totaal,ontbrekend);
        }
        return await uitpakken.ConfigureAwait(false);
    }

    private static DownloadStatus Voortgang(Taak taak,string fase,long gedaan,long totaal,int ontbrekend)
    {
        lock(taak.VoortgangSlot)
        {
            var nu=Environment.TickCount64;
            if(taak.Fase!=fase){taak.Fase=fase;taak.LaatsteBytes=gedaan;taak.LaatsteMeting=nu;taak.Snelheid=0;}
            else if(nu-taak.LaatsteMeting>=500)
            {
                var gemeten=Math.Max(0,gedaan-taak.LaatsteBytes)*1000d/(nu-taak.LaatsteMeting);
                taak.Snelheid=taak.Snelheid==0?gemeten:taak.Snelheid*.65+gemeten*.35;
                taak.LaatsteBytes=gedaan;taak.LaatsteMeting=nu;
            }
            var rest=taak.Snelheid>0&&totaal>gedaan?(long)Math.Ceiling((totaal-gedaan)/taak.Snelheid):(long?)null;
            return new(fase,(int)(gedaan*100/Math.Max(1,totaal)),Gedaan:gedaan,Totaal:totaal,Ontbrekend:ontbrekend,Snelheid:taak.Snelheid,RestSeconden:rest);
        }
    }
}
