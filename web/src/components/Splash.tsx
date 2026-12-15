import { vertaalTaal } from '@/taal'
import styles from './Splash.module.css'

export default function Splash({ melding = 'ReelStreamer laden…' }: { melding?: string }) {
  return (
    <main className={styles.splash} role="status" aria-live="polite">
      <img className={styles.achtergrond} src="/images/reelstreamer-splash.png" alt="" />
      <div className={styles.sluier} />
      <div className={styles.kaart}>
        <h1>{vertaalTaal('auto.reelstreamer_62a1a6ba')}</h1>
        <span className={styles.lader} aria-hidden="true" />
        <p>{melding}</p>
      </div>
    </main>
  )
}
