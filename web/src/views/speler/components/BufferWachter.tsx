// "Live streaming met buffer": pas afspelen als er genoeg vooruit geladen is, en bij haperen opnieuw vullen.
import { useEffect, useState } from 'react'
import styles from './Speler.module.css'

/** Groeit de voorraad zo lang niet, dan laadt de browser niet verder vooruit en spelen we toch af. */
const VASTGELOPEN_MS = 20_000

/** Hoeveel seconden er vanaf de huidige positie aaneengesloten geladen zijn. */
export function voorraad(video: Pick<HTMLVideoElement, 'buffered' | 'currentTime'>): number {
  const { buffered, currentTime } = video
  for (let i = 0; i < buffered.length; i++)
    if (buffered.start(i) <= currentTime + 0.5 && buffered.end(i) >= currentTime) return buffered.end(i) - currentTime
  return 0
}

export function BufferWachter({ video, seconden }: { video: HTMLVideoElement | null; seconden: number }) {
  const [vullen, setVullen] = useState(false)
  const [nu, setNu] = useState(0)

  useEffect(() => {
    if (!video || !seconden) return
    let bezig = true
    let meeste = 0
    let gegroeid = Date.now()
    setVullen(true)
    setNu(0)
    const stop = () => { bezig = false; setVullen(false) }
    const kijk = () => {
      if (!bezig) return
      const geladen = voorraad(video)
      setNu(Math.floor(geladen))
      if (geladen > meeste + 0.5) { meeste = geladen; gegroeid = Date.now() }
      const totEinde = Number.isFinite(video.duration) && video.currentTime + geladen >= video.duration - 0.5
      if (geladen >= seconden || totEinde || geladen > 0 && Date.now() - gegroeid > VASTGELOPEN_MS) {
        stop()
        void video.play()?.catch(() => {})
      }
    }
    const haperen = () => {
      if (!bezig) { bezig = true; meeste = 0; gegroeid = Date.now(); setVullen(true) }
      video.pause()
    }
    video.addEventListener('waiting', haperen)
    video.addEventListener('play', stop) // zelf op afspelen gedrukt: niet tegenhouden
    video.addEventListener('progress', kijk)
    const klok = window.setInterval(kijk, 500)
    return () => {
      window.clearInterval(klok)
      video.removeEventListener('waiting', haperen)
      video.removeEventListener('play', stop)
      video.removeEventListener('progress', kijk)
    }
  }, [video, seconden])

  if (!video || !seconden || !vullen) return null
  return <div className={styles.melding} role="status">
    Buffer vullen: {Math.min(nu, seconden)} van {seconden} s
    <button type="button" className="btn btn-sm btn-outline-light ms-2" onClick={() => void video.play()?.catch(() => {})}>Nu afspelen</button>
  </div>
}
