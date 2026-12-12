import styles from './Splash.module.css'

export default function Splash({ melding = 'NZBstreamer laden…' }: { melding?: string }) {
  return (
    <main className={styles.splash} role="status" aria-live="polite">
      <img className={styles.achtergrond} src="/images/nzbstreamer-splash.png" alt="" />
      <div className={styles.sluier} />
      <div className={styles.kaart}>
        <h1>NZBstreamer</h1>
        <span className={styles.lader} aria-hidden="true" />
        <p>{melding}</p>
      </div>
    </main>
  )
}
