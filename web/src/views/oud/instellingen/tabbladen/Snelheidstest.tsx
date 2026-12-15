import { vertaalTaal } from '@/taal'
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
      <h3 id="snelheidstitel" className="visually-hidden">{vertaalTaal('auto.snelheidstest_93186164')}</h3>
      <p>{vertaalTaal('auto.gebruikt_een_nzb_om_echte_stukken_op_te_halen_c56b1698')}</p>
      {recenteNzbs.length > 0 ? <>
        <label className="form-label" htmlFor="snelheid-nzb">{vertaalTaal('auto.nzb_67be7e69')}<Tip bij="snelheid-nzb" /></label>
        <select className="form-select" id="snelheid-nzb" value={nzbId} onChange={e => { zetNzbId(e.target.value); meting.reset() }}>
          {recenteNzbs.map(n => <option key={n.id} value={n.id}>{n.naam}</option>)}
        </select>
        <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => meting.mutate(nzbId)} disabled={!nzbId || meting.isPending}>
          {meting.isPending ? vertaalTaal('auto.bezig_waarde1_5_s_cf6d8ab2', { waarde1: aantalStappen(maximum) }) : vertaalTaal('auto.meten_8b5b8f9e')}
        </button>
      </> : <p>{vertaalTaal('auto.open_eerst_een_nzb_met_de_knop_bovenaan_0d5f46e7')}</p>}
      {meting.isError && <p role="alert" className={styles.fout}>{meting.error.message}</p>}
      {meting.data && <>
        <table className={`table table-striped table-hover align-middle ${styles.metingen}`}>
          <thead><tr><th>{vertaalTaal('auto.verbindingen_6cb1ab60')}</th><th>{vertaalTaal('auto.mb_s_07161c20')}</th><th>{vertaalTaal('auto.segmenten_9ace9c95')}</th><th>{vertaalTaal('auto.resultaat_d168628a')}</th><th>{vertaalTaal('auto.instellen_ac8e857f')}</th></tr></thead>
          <tbody>{meting.data.map(r => <tr key={r.verbindingen} className={r === snelste ? styles.snelste : undefined}>
            <td>{r.verbindingen}</td>
            <td>{r.fout ? '—' : r.mBps.toFixed(2)}{!r.fout && <div className={styles.balk}><span style={{ width: `${balkMaximum ? Math.max(2, r.mBps / balkMaximum * 100) : 0}%` }} /></div>}</td>
            <td>{r.segmenten}</td>
            <td>{r.fout || (r === snelste ? vertaalTaal('auto.snelste_343498bd') : '')}</td>
            <td><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => gebruik(r.verbindingen)} disabled={Boolean(r.fout)}>{vertaalTaal('auto.gebruik_e8df8fe4')} {r.verbindingen}</button></td>
          </tr>)}</tbody>
        </table>
        {advies && <p role="status">{vertaalTaal('auto.advies_095524ad')} {advies.verbindingen} {advies.verbindingen === 1 ? vertaalTaal('auto.verbinding_5421043f') : vertaalTaal('auto.verbindingen_b451c940')}</p>}
      </>}
    </section></Paneel>
  )
}
