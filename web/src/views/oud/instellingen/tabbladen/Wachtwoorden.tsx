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
  if (lijst.isPending || instellingen.isPending) return <p role="status">Wachtwoorden laden…</p>
  if (lijst.isError || instellingen.isError) return <div role="alert"><p>De wachtwoorden konden niet worden geladen.</p><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => { void lijst.refetch(); void instellingen.refetch() }}>Opnieuw proberen</button></div>

  return <div>
    <PaneelKolommen opslag="instellingen-panelen-wachtwoorden" blokken={{
      voorkeur: <WachtwoordVoorkeurForm bron={instellingen.data} bijwerken={waarden => cache.setQueryData(['instellingen', 'wachtwoorden'], waarden)} />,
      toevoegen: <Paneel titel="Wachtwoord toevoegen"><form className={styles.wachtwoordToevoegen} onSubmit={e => { e.preventDefault(); if (nieuw.trim()) toevoegen.mutate(nieuw) }}>
      <label className="form-label" htmlFor="eigen-wachtwoord">Eigen wachtwoord toevoegen<Tip bij="eigen-wachtwoord" /></label>
      <div className="input-group"><span className="input-group-text"><Teken naam="lock" /></span><input className="form-control" id="eigen-wachtwoord" type="password" autoComplete="new-password" maxLength={128} value={nieuw} onChange={e => zetNieuw(e.target.value)} /></div>
      <button className="btn btn-primary" type="submit" disabled={!nieuw.trim() || toevoegen.isPending}>{toevoegen.isPending ? 'Toevoegen…' : 'Toevoegen'}</button>
      {toevoegen.isError && <p role="alert">{toevoegen.error.message || 'Wachtwoord toevoegen mislukt.'}</p>}
    </form></Paneel>,
      lijst: <Paneel titel="Wachtwoorden">{lijst.data.length === 0 ? <p>Nog geen wachtwoorden. Werkt een wachtwoord bij afspelen, dan komt het hier.</p> : <div className={styles.wachtwoordTabel}>
      <table className="table table-striped table-hover align-middle">
        <thead><tr><th>Wachtwoord</th><th>Afzender</th><th>Keren gewerkt</th><th>Laatst</th><th>Type</th><th>Actie</th></tr></thead>
        <tbody>{lijst.data.map(r => {
          const sleutel = wachtwoordRijSleutel(r)
          const toon = zichtbaar.has(sleutel)
          return <tr key={sleutel}>
            <td><code>{toon ? r.wachtwoord : '••••••'}</code> <button className="btn btn-sm btn-outline-primary" type="button" aria-label={toon ? 'Wachtwoord verbergen' : 'Wachtwoord tonen'} onClick={() => zetZichtbaar(huidig => { const nieuwSet = new Set(huidig); if (toon) nieuwSet.delete(sleutel); else nieuwSet.add(sleutel); return nieuwSet })}>{toon ? '🙈' : '👁'}</button></td>
            <td>{r.afzender || 'iedereen'}</td><td>{r.keren}</td><td>{new Date(r.laatst).toLocaleDateString('nl-NL')}</td><td>{r.eigen ? 'eigen' : ''}</td>
            <td><button className="btn btn-sm btn-outline-danger" type="button" onClick={() => verwijderen.mutate({ wachtwoord: r.wachtwoord, afzender: r.afzender })} disabled={verwijderen.isPending}>Verwijderen</button></td>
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
    onSuccess: (_data, opgeslagen) => { bijwerken(opgeslagen); zetWaarden(opgeslagen); zetMelding('Opgeslagen'); zetFout(''); zetVeldfouten({}) },
    onError: error => {
      if (error instanceof ApiFout && error.fouten) zetVeldfouten(error.fouten)
      else zetFout(error instanceof Error ? error.message : 'Opslaan mislukt.')
    },
  })
  const gewijzigd = JSON.stringify(waarden) !== JSON.stringify(bron)
  const wijzig = (patch: Partial<WachtwoordInstellingen>) => { zetWaarden(v => ({ ...v, ...patch })); zetMelding(''); zetFout(''); zetVeldfouten({}) }
  return <Paneel titel="Automatisch proberen"><form className={styles.wachtwoordVoorkeur} onSubmit={e => { e.preventDefault(); if (gewijzigd) opslaan.mutate(waarden) }}>
    <h3 className="visually-hidden">Automatisch proberen</h3>
    <fieldset disabled={opslaan.isPending} className={styles.wachtwoordVoorkeurVelden}>
      <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={waarden.aan} onChange={e => wijzig({ aan: e.target.checked })} /></span> Wachtwoorden onthouden en automatisch proberen<Tip bij="wachtwoorden-aan" /></label>
      <label className="form-label" htmlFor="max-kandidaten">Maximaal proberen<Tip bij="max-kandidaten" /></label>
      <input className="form-control" id="max-kandidaten" type="number" min="1" max="50" step="1" value={waarden.maxKandidaten} aria-invalid={Boolean(veldfouten.maxKandidaten)} onChange={e => wijzig({ maxKandidaten: e.target.value === '' ? 1 : Number(e.target.value) })} />
      {veldfouten.maxKandidaten && <span className={styles.fout}>{veldfouten.maxKandidaten}</span>}
    </fieldset>
    {fout && <p role="alert">{fout}</p>}{melding && <p role="status">{melding}</p>}
    <button className="btn btn-primary" type="submit" disabled={!gewijzigd || opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</button>
  </form></Paneel>
}
