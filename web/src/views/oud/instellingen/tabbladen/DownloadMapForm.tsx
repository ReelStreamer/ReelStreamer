import { vertaalTaal } from '@/taal'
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
    onSuccess: waarden => { bijwerken(waarden); zetMap(waarden.map); zetMelding(vertaalTaal('auto.map_opgeslagen_3163670e')) },
    onError: error => zetMelding(error instanceof Error ? error.message : 'Map opslaan is mislukt.'),
  })
  const standaard = useMutation({
    mutationFn: api.downloadMapStandaard,
    onSuccess: waarden => { bijwerken(waarden); zetMap(waarden.map); zetMelding(vertaalTaal('auto.de_standaard_downloadmap_wordt_gebruikt_87623e8d')) },
    onError: error => zetMelding(error instanceof Error ? error.message : 'De standaard downloadmap instellen is mislukt.'),
  })
  const bezig = opslaan.isPending || standaard.isPending
  return <form noValidate onSubmit={event => { event.preventDefault(); zetMelding(''); opslaan.mutate() }}>
    <Paneel titel="Map voor tijdelijke bestanden"><div className={styles.formulier}>
      <p>{vertaalTaal('auto.hier_bewaart_reelstreamer_gedownloade_en_uitgepakte__69c441d0')}</p>
      <label className="form-label" htmlFor="download-map">{vertaalTaal('auto.map_op_de_server_292efdea')}</label>
      <ServerMapKiezer id="download-map" value={map} onChange={waarde => { zetMap(waarde); zetMelding('') }} />
      {!bron.eigenMap && <small>{vertaalTaal('auto.standaardmap_be290d6b')} {bron.standaardMap}</small>}
      {melding && <p role={opslaan.isError || standaard.isError ? "alert" : "status"}>{melding}</p>}
      <div className="d-flex gap-2">
        <button className="btn btn-primary" type="submit" disabled={bezig || !map.trim()}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button>
        {bron.eigenMap && <button className="btn btn-outline-secondary" type="button" disabled={bezig} onClick={() => { zetMelding(''); standaard.mutate() }}>{standaard.isPending ? vertaalTaal('auto.herstellen_29fdd71d') : vertaalTaal('auto.standaardmap_gebruiken_796e5efb')}</button>}
      </div>
    </div></Paneel>
  </form>
}
