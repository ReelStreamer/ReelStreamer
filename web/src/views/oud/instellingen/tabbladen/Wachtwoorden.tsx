import { vertaalTaal } from '@/taal'
import Tip from '../Tip'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api, ApiFout } from '../../../../api/client'
import { type WachtwoordInstellingen } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'
import PaneelKolommen from '@/ui/PaneelKolommen'
import { Teken } from './gedeeld'

const wachtwoordRijSleutel = (r: import('../../../../api/typen').BekendWachtwoord) => JSON.stringify([r.wachtwoord, r.afzender, r.categorie])

export function WachtwoordenPaneel() {
  const cache = useQueryClient()
  const lijst = useQuery({ queryKey: ['wachtwoorden'], queryFn: api.wachtwoorden, retry: false })
  const instellingen = useQuery({ queryKey: ['instellingen', 'wachtwoorden'], queryFn: api.wachtwoordInstellingen, retry: false })
  const [nieuw, zetNieuw] = useState('')
  const [zichtbaar, zetZichtbaar] = useState<Set<string>>(() => new Set())
  const toevoegen = useMutation({
    mutationFn: api.wachtwoordToevoegen,
    onSuccess: async () => { zetNieuw(''); await cache.invalidateQueries({ queryKey: ['wachtwoorden'] }) },
  })
  const verwijderen = useMutation({
    mutationFn: ({ wachtwoord, afzender }: { wachtwoord: string; afzender: string | null }) => api.wachtwoordVerwijderen(wachtwoord, afzender),
    onSuccess: () => cache.invalidateQueries({ queryKey: ['wachtwoorden'] }),
  })
  if (lijst.isPending || instellingen.isPending) return <p role="status">{vertaalTaal('auto.wachtwoorden_laden_bc581db0')}</p>
  if (lijst.isError || instellingen.isError) return <div role="alert"><p>{vertaalTaal('auto.de_wachtwoorden_konden_niet_worden_geladen_f7e93fbf')}</p><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => { void lijst.refetch(); void instellingen.refetch() }}>{vertaalTaal('auto.opnieuw_proberen_9cfe9e0d')}</button></div>

  return <div>
    <PaneelKolommen opslag="instellingen-panelen-wachtwoorden" blokken={{
      voorkeur: <WachtwoordVoorkeurForm bron={instellingen.data} bijwerken={waarden => cache.setQueryData(['instellingen', 'wachtwoorden'], waarden)} />,
      toevoegen: <Paneel titel="Wachtwoord toevoegen"><form className={styles.wachtwoordToevoegen} onSubmit={e => { e.preventDefault(); if (nieuw.trim()) toevoegen.mutate(nieuw) }}>
      <label className="form-label" htmlFor="eigen-wachtwoord">{vertaalTaal('auto.eigen_wachtwoord_toevoegen_d451b383')}<Tip bij="eigen-wachtwoord" /></label>
      <div className="input-group"><span className="input-group-text"><Teken naam="lock" /></span><input className="form-control" id="eigen-wachtwoord" type="password" autoComplete="new-password" maxLength={128} value={nieuw} onChange={e => zetNieuw(e.target.value)} /></div>
      <button className="btn btn-primary" type="submit" disabled={!nieuw.trim() || toevoegen.isPending}>{toevoegen.isPending ? vertaalTaal('auto.toevoegen_73266017') : vertaalTaal('auto.toevoegen_3ac669cb')}</button>
      {toevoegen.isError && <p role="alert">{toevoegen.error.message || 'Wachtwoord toevoegen mislukt.'}</p>}
    </form></Paneel>,
      lijst: <Paneel titel="Wachtwoorden">{lijst.data.length === 0 ? <p>{vertaalTaal('auto.nog_geen_wachtwoorden_werkt_een_wachtwoord_bij_afspe_1eb81b6c')}</p> : <div className={styles.wachtwoordTabel}>
      <table className="table table-striped table-hover align-middle">
        <thead><tr><th>{vertaalTaal('auto.wachtwoord_7b29042f')}</th><th>{vertaalTaal('auto.afzender_036144da')}</th><th>{vertaalTaal('auto.keren_gewerkt_a552897b')}</th><th>{vertaalTaal('auto.laatst_0141a2c4')}</th><th>{vertaalTaal('auto.type_d155d06d')}</th><th>{vertaalTaal('auto.actie_93439839')}</th></tr></thead>
        <tbody>{lijst.data.map(r => {
          const sleutel = wachtwoordRijSleutel(r)
          const toon = zichtbaar.has(sleutel)
          return <tr key={sleutel}>
            <td><code>{toon ? r.wachtwoord : '••••••'}</code> <button className="btn btn-sm btn-outline-primary" type="button" aria-label={toon ? vertaalTaal('auto.wachtwoord_verbergen_8f1e40ab') : vertaalTaal('auto.wachtwoord_tonen_10945ef5')} onClick={() => zetZichtbaar(huidig => { const nieuwSet = new Set(huidig); if (toon) nieuwSet.delete(sleutel); else nieuwSet.add(sleutel); return nieuwSet })}>{toon ? '🙈' : '👁'}</button></td>
            <td>{r.afzender || 'iedereen'}</td><td>{r.keren}</td><td>{new Date(r.laatst).toLocaleDateString('nl-NL')}</td><td>{r.eigen ? vertaalTaal('auto.eigen_f0deda07') : ''}</td>
            <td><button className="btn btn-sm btn-outline-danger" type="button" onClick={() => verwijderen.mutate({ wachtwoord: r.wachtwoord, afzender: r.afzender })} disabled={verwijderen.isPending}>{vertaalTaal('auto.verwijderen_f69c8424')}</button></td>
          </tr>
        })}</tbody>
      </table>
    </div>}</Paneel>,
    }} />
    {verwijderen.isError && <p role="alert">{verwijderen.error.message || 'Wachtwoord verwijderen mislukt.'}</p>}
  </div>
}

function WachtwoordVoorkeurForm({ bron, bijwerken }: { bron: WachtwoordInstellingen; bijwerken: (waarden: WachtwoordInstellingen) => void }) {
  const [waarden, zetWaarden] = useState(bron)
  const [melding, zetMelding] = useState('')
  const [fout, zetFout] = useState('')
  const [veldfouten, zetVeldfouten] = useState<Record<string, string>>({})
  const opslaan = useMutation({
    mutationFn: api.wachtwoordInstellingenOpslaan,
    onSuccess: (_data, opgeslagen) => { bijwerken(opgeslagen); zetWaarden(opgeslagen); zetMelding(vertaalTaal('auto.opgeslagen_b79010e2')); zetFout(''); zetVeldfouten({}) },
    onError: error => {
      if (error instanceof ApiFout && error.fouten) zetVeldfouten(error.fouten)
      else zetFout(error instanceof Error ? error.message : 'Opslaan mislukt.')
    },
  })
  const gewijzigd = JSON.stringify(waarden) !== JSON.stringify(bron)
  const wijzig = (patch: Partial<WachtwoordInstellingen>) => { zetWaarden(v => ({ ...v, ...patch })); zetMelding(''); zetFout(''); zetVeldfouten({}) }
  return <Paneel titel="Automatisch proberen"><form className={styles.wachtwoordVoorkeur} onSubmit={e => { e.preventDefault(); if (gewijzigd) opslaan.mutate(waarden) }}>
    <h3 className="visually-hidden">{vertaalTaal('auto.automatisch_proberen_06d8124e')}</h3>
    <fieldset disabled={opslaan.isPending} className={styles.wachtwoordVoorkeurVelden}>
      <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.aan} onChange={e => wijzig({ aan: e.target.checked })} /></span> {vertaalTaal('auto.wachtwoorden_onthouden_en_automatisch_proberen_5391c512')}<Tip bij="wachtwoorden-aan" /></label>
      <label className="form-label" htmlFor="max-kandidaten">{vertaalTaal('auto.maximaal_proberen_2bf58076')}<Tip bij="max-kandidaten" /></label>
      <input className="form-control" id="max-kandidaten" type="number" min="1" max="50" step="1" value={waarden.maxKandidaten} aria-invalid={Boolean(veldfouten.maxKandidaten)} onChange={e => wijzig({ maxKandidaten: e.target.value === '' ? 1 : Number(e.target.value) })} />
      {veldfouten.maxKandidaten && <span className={styles.fout}>{veldfouten.maxKandidaten}</span>}
    </fieldset>
    {fout && <p role="alert">{fout}</p>}{melding && <p role="status">{melding}</p>}
    <button className="btn btn-primary" type="submit" disabled={!gewijzigd || opslaan.isPending}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button>
  </form></Paneel>
}
