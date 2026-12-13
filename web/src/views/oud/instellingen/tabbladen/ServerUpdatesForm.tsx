import type { ServerUpdates as ServerUpdatesGegevens } from '../../../../api/typen'
import { useMutation } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { api } from '../../../../api/client'
import { type ServerUpdateStatus } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'

export function ServerUpdatesForm({ bron, bijwerken }: { bron: ServerUpdatesGegevens; bijwerken: (waarden: ServerUpdatesGegevens) => void }) {
  const [automatisch, zetAutomatisch] = useState(bron.automatisch)
  const [status, zetStatus] = useState<ServerUpdateStatus>(bron.status)
  const [melding, zetMelding] = useState('')
  const [handmatigeUpdateActief, zetHandmatigeUpdateActief] = useState(false)
  const opslaan = useMutation({
    mutationFn: () => api.serverUpdatesOpslaan({ automatisch }),
    onSuccess: () => { bijwerken({ ...bron, automatisch }); zetMelding('Update-instellingen opgeslagen.') },
    onError: error => zetMelding(error instanceof Error ? error.message : 'Update-instellingen opslaan is mislukt.'),
  })
  const controleren = useMutation({
    mutationFn: api.serverUpdatesControleren,
    onSuccess: waarde => { zetStatus(waarde); zetMelding(waarde.melding ?? '') },
    onError: error => zetMelding(error instanceof Error ? error.message : 'GitHub-release controleren is mislukt.'),
  })
  const installeren = useMutation({
    mutationFn: api.serverUpdatesInstalleren,
    onSuccess: async () => {
      zetStatus(waarde => ({ ...waarde, fase: 'controleren', melding: 'De update wordt opnieuw gecontroleerd en klaargezet.' }))
      zetMelding('De server en webclient worden bijgewerkt zodra het installatiepakket klaar is.')
      zetHandmatigeUpdateActief(true)
    },
    onError: error => zetMelding(error instanceof Error ? error.message : 'De serverupdate kon niet worden gestart.'),
  })
  useEffect(() => {
    if (!handmatigeUpdateActief) return
    let actief = true
    const vernieuw = async () => {
      try {
        const waarde = await api.serverUpdates()
        if (!actief) return
        bijwerken(waarde)
        zetStatus(waarde.status)
        if (['actueel', 'fout', 'herstart-binnenkort'].includes(waarde.status.fase)) zetHandmatigeUpdateActief(false)
      } catch {
        if (actief) zetHandmatigeUpdateActief(false)
      }
    }
    const timer = window.setInterval(() => { void vernieuw() }, 2000)
    void vernieuw()
    return () => { actief = false; window.clearInterval(timer) }
  }, [handmatigeUpdateActief, bijwerken])
  const updateBeschikbaar = status.fase === 'beschikbaar'
  return <div className={styles.kolommen}>
    <Paneel titel="Server en webclient bijwerken"><div className={styles.formulier}>
      <p>De server levert ook de gekoppelde webclient. Een serverupdate werkt ze daarom samen bij. Automatisch installeren staat standaard uit; na “Nu controleren” kun je een gevonden update hier zelf installeren.</p>
      <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={automatisch} onChange={event => { zetAutomatisch(event.target.checked); zetMelding('') }} /></span> Updates automatisch installeren</label>
      <p>Releases worden rechtstreeks van GitHub opgehaald en op SHA-256 gecontroleerd.</p>
      <div className="d-flex gap-2 mt-3">
        <button className="btn btn-primary" type="button" disabled={opslaan.isPending} onClick={() => { zetMelding(''); opslaan.mutate() }}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</button>
        <button className="btn btn-outline-primary" type="button" disabled={controleren.isPending || installeren.isPending} onClick={() => { zetMelding(''); controleren.mutate() }}>{controleren.isPending ? 'Controleren…' : 'Nu controleren'}</button>
        {updateBeschikbaar && <button className="btn btn-primary" type="button" disabled={installeren.isPending} onClick={() => { zetMelding(''); installeren.mutate() }}>{installeren.isPending ? 'Update starten…' : 'Update nu installeren'}</button>}
      </div>
      <p className="mt-3 mb-1">Huidige versie: {status.huidigeVersie}</p>
      {status.nieuwsteVersie && status.nieuwsteVersie !== status.huidigeVersie && <p>Beschikbaar: {status.nieuwsteVersie}{status.releaseUrl && <> — <a href={status.releaseUrl} target="_blank" rel="noreferrer">release bekijken</a></>}</p>}
      {updateBeschikbaar && <p>Bestand: {status.bestand} (SHA-256 gecontroleerd na download)</p>}
      {status.melding && <p role={status.fase === 'fout' ? 'alert' : 'status'}>{status.melding}</p>}
      {melding && <p role={opslaan.isError || controleren.isError ? 'alert' : 'status'}>{melding}</p>}
      {status.gecontroleerd && <small>Laatst gecontroleerd: {new Date(status.gecontroleerd).toLocaleString('nl-NL')}</small>}
    </div></Paneel>
  </div>
}
