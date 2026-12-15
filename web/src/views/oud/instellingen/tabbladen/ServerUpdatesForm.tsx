import { vertaalTaal } from '@/taal'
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
    onSuccess: () => { bijwerken({ ...bron, automatisch }); zetMelding(vertaalTaal('auto.update_instellingen_opgeslagen_5f0f39ce')) },
    onError: error => zetMelding(error instanceof Error ? error.message : 'Update-instellingen opslaan is mislukt.'),
  })
  const controleren = useMutation({
    mutationFn: api.serverUpdatesControleren,
    onSuccess: zetStatus,
    onError: error => zetMelding(error instanceof Error ? error.message : 'GitHub-release controleren is mislukt.'),
  })
  const installeren = useMutation({
    mutationFn: api.serverUpdatesInstalleren,
    onSuccess: async () => {
      zetStatus(waarde => ({ ...waarde, fase: 'controleren', melding: 'De update wordt opnieuw gecontroleerd en klaargezet.' }))
      zetMelding(vertaalTaal('auto.de_server_en_webclient_worden_bijgewerkt_zodra_het_i_d6ce23fc'))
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
      <p>{vertaalTaal('auto.de_server_levert_ook_de_gekoppelde_webclient_een_ser_7cf39824')}</p>
      <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={automatisch} onChange={event => { zetAutomatisch(event.target.checked); zetMelding('') }} /></span> {vertaalTaal('auto.updates_automatisch_installeren_00ac0162')}</label>
      <p>{vertaalTaal('auto.releases_worden_rechtstreeks_van_github_opgehaald_en_52d6ecdf')}</p>
      <div className="d-flex gap-2 mt-3">
        <button className="btn btn-primary" type="button" disabled={opslaan.isPending} onClick={() => { zetMelding(''); opslaan.mutate() }}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button>
        <button className="btn btn-outline-primary" type="button" disabled={controleren.isPending || installeren.isPending} onClick={() => { zetMelding(''); controleren.mutate() }}>{controleren.isPending ? vertaalTaal('auto.controleren_577a5728') : vertaalTaal('auto.nu_controleren_eb0d5301')}</button>
        {updateBeschikbaar && <button className="btn btn-primary" type="button" disabled={installeren.isPending} onClick={() => { zetMelding(''); installeren.mutate() }}>{installeren.isPending ? vertaalTaal('auto.update_starten_fa3bd6cf') : vertaalTaal('auto.update_nu_installeren_93bf8382')}</button>}
      </div>
      <p className="mt-3 mb-1">{vertaalTaal('auto.huidige_versie_3d86f99c')} {status.huidigeVersie}</p>
      {status.nieuwsteVersie && status.nieuwsteVersie !== status.huidigeVersie && <p>{vertaalTaal('auto.beschikbaar_20d3f846')} {status.nieuwsteVersie}{status.releaseUrl && <> — <a href={status.releaseUrl} target="_blank" rel="noreferrer">{vertaalTaal('auto.release_bekijken_a07f0bb7')}</a></>}</p>}
      {updateBeschikbaar && <p>{vertaalTaal('auto.bestand_785f74de')} {status.bestand} {vertaalTaal('auto.sha_256_gecontroleerd_na_download_6d5e45b0')}</p>}
      {status.melding && <p role={status.fase === 'fout' ? "alert" : "status"}>{status.melding}</p>}
      {melding && <p role={opslaan.isError || controleren.isError || installeren.isError ? "alert" : "status"}>{melding}</p>}
      {status.gecontroleerd && <small>{vertaalTaal('auto.laatst_gecontroleerd_1d1e87d5')} {new Date(status.gecontroleerd).toLocaleString('nl-NL')}</small>}
    </div></Paneel>
  </div>
}
