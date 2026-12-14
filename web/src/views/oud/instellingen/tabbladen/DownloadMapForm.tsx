import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../../../api/client'
import { type DownloadMapInstellingen } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import ServerMapKiezer from '@/onderdelen/ServerMapKiezer'
import Paneel from '@/ui/Paneel'

export function DownloadMapForm({ bron, bijwerken }: { bron: DownloadMapInstellingen; bijwerken: (waarden: DownloadMapInstellingen) => void }) {
  const [map, zetMap] = useState(bron.map)
  const [melding, zetMelding] = useState('')
  const opslaan = useMutation({
    mutationFn: () => api.downloadMapOpslaan(map.trim()),
    onSuccess: waarden => { bijwerken(waarden); zetMap(waarden.map); zetMelding('Map opgeslagen.') },
    onError: error => zetMelding(error instanceof Error ? error.message : 'Map opslaan is mislukt.'),
  })
  const standaard = useMutation({
    mutationFn: api.downloadMapStandaard,
    onSuccess: waarden => { bijwerken(waarden); zetMap(waarden.map); zetMelding('De standaard downloadmap wordt gebruikt.') },
    onError: error => zetMelding(error instanceof Error ? error.message : 'De standaard downloadmap instellen is mislukt.'),
  })
  const bezig = opslaan.isPending || standaard.isPending
  return <form noValidate onSubmit={event => { event.preventDefault(); zetMelding(''); opslaan.mutate() }}>
    <Paneel titel="Map voor tijdelijke bestanden"><div className={styles.formulier}>
      <p>Hier bewaart ReelStreamer gedownloade en uitgepakte bestanden. Kies een map op de server, bijvoorbeeld op een externe schijf. De browser bladert door de mappen van de server; ReelStreamer test bij opslaan of de map schrijfbaar is.</p>
      <label className="form-label" htmlFor="download-map">Map op de server</label>
      <ServerMapKiezer id="download-map" value={map} onChange={waarde => { zetMap(waarde); zetMelding('') }} />
      {!bron.eigenMap && <small>Standaardmap: {bron.standaardMap}</small>}
      {melding && <p role={opslaan.isError || standaard.isError ? 'alert' : 'status'}>{melding}</p>}
      <div className="d-flex gap-2">
        <button className="btn btn-primary" type="submit" disabled={bezig || !map.trim()}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</button>
        {bron.eigenMap && <button className="btn btn-outline-secondary" type="button" disabled={bezig} onClick={() => { zetMelding(''); standaard.mutate() }}>{standaard.isPending ? 'Herstellen…' : 'Standaardmap gebruiken'}</button>}
      </div>
    </div></Paneel>
  </form>
}
