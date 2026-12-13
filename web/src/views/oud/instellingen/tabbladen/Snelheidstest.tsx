import Tip from '../Tip'
import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { verbindingenApi, type SnelheidMeting } from '../../../../api/verbindingen'
import { type RecenteNzb } from '../../../../api/recenteNzbs'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'

function aantalStappen(maximum: number) {
  let stappen = 1
  for (let n = 1; n < maximum && stappen < 8; n *= 2) stappen++
  return stappen
}

export function Snelheidstest({ recenteNzbs, maximum, gebruik }: { recenteNzbs: RecenteNzb[]; maximum: number; gebruik: (aantal: number) => void }) {
  const [nzbId, zetNzbId] = useState(recenteNzbs[0]?.id ?? '')
  const meting = useMutation({ mutationFn: verbindingenApi.snelheidstest })
  const gelukte = (meting.data ?? []).filter(r => !r.fout && Number.isFinite(r.mBps) && r.mBps >= 0)
  const snelste = gelukte.reduce<SnelheidMeting | null>((beste, rij) => !beste || rij.mBps > beste.mBps ? rij : beste, null)
  const advies = snelste ? [...gelukte].sort((a, b) => a.verbindingen - b.verbindingen).find(r => r.mBps >= snelste.mBps * 0.95) : null
  const balkMaximum = Math.max(0, ...gelukte.map(r => r.mBps))

  return (
    <Paneel titel="Snelheidstest"><section className={styles.snelheid} aria-labelledby="snelheidstitel">
      <h3 id="snelheidstitel" className="visually-hidden">Snelheidstest</h3>
      <p>Gebruikt een NZB om echte stukken op te halen.</p>
      {recenteNzbs.length > 0 ? <>
        <label className="form-label" htmlFor="snelheid-nzb">NZB<Tip bij="snelheid-nzb" /></label>
        <select className="form-select" id="snelheid-nzb" value={nzbId} onChange={e => { zetNzbId(e.target.value); meting.reset() }}>
          {recenteNzbs.map(n => <option key={n.id} value={n.id}>{n.naam}</option>)}
        </select>
        <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => meting.mutate(nzbId)} disabled={!nzbId || meting.isPending}>
          {meting.isPending ? `Bezig… (± ${aantalStappen(maximum)} × 5 s)` : 'Meten'}
        </button>
      </> : <p>Open eerst een NZB met de knop bovenaan.</p>}
      {meting.isError && <p role="alert" className={styles.fout}>{meting.error.message}</p>}
      {meting.data && <>
        <table className={`table table-striped table-hover align-middle ${styles.metingen}`}>
          <thead><tr><th>Verbindingen</th><th>MB/s</th><th>Segmenten</th><th>Resultaat</th><th>Instellen</th></tr></thead>
          <tbody>{meting.data.map(r => <tr key={r.verbindingen} className={r === snelste ? styles.snelste : undefined}>
            <td>{r.verbindingen}</td>
            <td>{r.fout ? '—' : r.mBps.toFixed(2)}{!r.fout && <div className={styles.balk}><span style={{ width: `${balkMaximum ? Math.max(2, r.mBps / balkMaximum * 100) : 0}%` }} /></div>}</td>
            <td>{r.segmenten}</td>
            <td>{r.fout || (r === snelste ? 'Snelste' : '')}</td>
            <td><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => gebruik(r.verbindingen)} disabled={Boolean(r.fout)}>Gebruik {r.verbindingen}</button></td>
          </tr>)}</tbody>
        </table>
        {advies && <p role="status">Advies: {advies.verbindingen} {advies.verbindingen === 1 ? 'verbinding' : 'verbindingen'}</p>}
      </>}
    </section></Paneel>
  )
}
