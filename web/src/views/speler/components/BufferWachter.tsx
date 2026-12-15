// "Live streaming met buffer": pas afspelen als er genoeg vooruit geladen is, en bij haperen opnieuw vullen.
import { vertaalTaal } from '@/taal'
import { useEffect, useState } from 'react'
import styles from './Speler.module.css'

/** Groeit de voorraad zo lang niet, dan laadt de browser niet verder vooruit en spelen we toch af. */
const VASTGELOPEN_MS = 20_000
/** Slim: zo lang meten, met minstens zoveel voorraad, en zoveel sneller dan afspelen moet het laden gaan. */
const MEET_MS = 5_000
const SLIM_VOORRAAD = 10
const SLIM_TEMPO = 1.2

/** Hoeveel seconden er vanaf de huidige positie aaneengesloten geladen zijn. */
export function voorraad(video: Pick<HTMLVideoElement, 'buffered' | 'currentTime'>): number {
  const { buffered, currentTime } = video
  for (let i = 0; i < buffered.length; i++)
    if (buffered.start(i) <= currentTime + 0.5 && buffered.end(i) >= currentTime) return buffered.end(i) - currentTime
  return 0
}

export function BufferWachter({ video, seconden, slim = false }: { video: HTMLVideoElement | null; seconden: number; slim?: boolean }) {
  const [vullen, setVullen] = useState(false)
  const [nu, setNu] = useState(0)
  const [tempo, setTempo] = useState(0) // geladen seconden per seconde wachten

  useEffect(() => {
    if (!video || !seconden) return
    let bezig = true
    let meeste = 0
    let gegroeid = Date.now()
    let begin = Date.now()
    let beginVoorraad = voorraad(video)
    setVullen(true)
    setNu(0)
    setTempo(0)
    const stop = () => { bezig = false; setVullen(false) }
    const kijk = () => {
      if (!bezig) return
      const geladen = voorraad(video)
      setNu(Math.floor(geladen))
      const duur = Date.now() - begin
      const snelheid = duur >= MEET_MS ? (geladen - beginVoorraad) / (duur / 1000) : 0
      setTempo(snelheid)
      const snelGenoeg = slim && geladen >= SLIM_VOORRAAD && snelheid >= SLIM_TEMPO
      if (geladen > meeste + 0.5) { meeste = geladen; gegroeid = Date.now() }
      const totEinde = Number.isFinite(video.duration) && video.currentTime + geladen >= video.duration - 0.5
      if (geladen >= seconden || snelGenoeg || totEinde || geladen > 0 && Date.now() - gegroeid > VASTGELOPEN_MS) {
        stop()
        void video.play()?.catch(() => {})
      }
    }
    const haperen = () => {
      if (!bezig) {
        bezig = true
        meeste = 0
        gegroeid = begin = Date.now()
        beginVoorraad = voorraad(video)
        setVullen(true)
      }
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
  }, [video, seconden, slim])

  if (!video || !seconden || !vullen) return null
  return <div className={styles.melding} role="status">
    {vertaalTaal('auto.buffer_vullen_108d4483')} {Math.min(nu, seconden)} {vertaalTaal('auto.van_9625faa2')} {seconden} {vertaalTaal('auto.s_f60c4582')}
    {tempo > 0 && ` · laadt ${tempo.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}× zo snel als afspelen`}
    <button type="button" className="btn btn-sm btn-outline-light ms-2" onClick={() => void video.play()?.catch(() => {})}>{vertaalTaal('auto.nu_afspelen_2de72c76')}</button>
  </div>
}
