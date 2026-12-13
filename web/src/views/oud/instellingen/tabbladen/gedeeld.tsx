import Tip from '../Tip'
import { type ReactNode } from 'react'
import styles from '../Instellingen.module.css'

export const queryKey = ['instellingen', 'verbindingen'] as const

export function Teken({ naam }: { naam: string }) {
  return <svg className={`sa-icon ${styles.icoon}`} aria-hidden="true"><use href={`/icons/sprite.svg#${naam}`}></use></svg>
}

export function Veld({ naam, label, fout, kinderen }: { naam: string; label: string; fout?: string; kinderen: ReactNode }) {
  return (
    <div className={styles.veld}>
      <label className="form-label" htmlFor={naam}>{label}<Tip bij={naam} /></label>
      {kinderen}
      {fout && <span id={`${naam}-fout`} className={styles.fout}>{fout}</span>}
    </div>
  )
}
