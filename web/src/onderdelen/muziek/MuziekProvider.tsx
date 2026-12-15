// Eén muziekspeler onderaan de indeling: de muziek loopt door terwijl je bladert.
import { vertaalTaal } from '@/taal'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router'
import { useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Card } from 'react-bootstrap'
import { bestandAdres } from '@/onderdelen/uitpakken'
import { leesKoekje, zetKoekje } from '@/helpers/koekje'
import { MuziekContext, type Spoor } from './context'
import { haal } from '@/api/client'
import { useAanmelding } from '@/onderdelen/aanmelding'
import { usePluginVoorkeuren } from '@/onderdelen/pluginVoorkeuren'
import { onthoudVolume } from '../volume'

const MuziekProvider = ({ children }: { children: ReactNode }) => {
  const [lijst, setLijst] = useState<Spoor[]>([])
  const [nu, setNu] = useState(0)
  const [fout, setFout] = useState('')
  const [stap, setStap] = useState('')
  const [autoplay, setAutoplay] = useState(() => leesKoekje('reelstreamer_muziek_autoplay') !== 'uit')
  const voorkeur = usePluginVoorkeuren('muziek')
  const aanmelding = useAanmelding().data
  const cache = useQueryClient()
  const audio = useRef<HTMLAudioElement>(null)
  const koppelAudio = useCallback((speler: HTMLAudioElement | null) => { audio.current = speler; onthoudVolume(speler) }, [])
  const huidig = lijst[nu] ?? null
  const { pathname } = useLocation()

  useEffect(() => {
    if (typeof voorkeur.data?.waarden.autoplay === 'boolean') setAutoplay(voorkeur.data.waarden.autoplay)
  }, [voorkeur.data?.waarden.autoplay])

  // Niet twee geluiden door elkaar: bij de videospeler gaat de muziek op pauze.
  useEffect(() => {
    if (pathname.startsWith('/afspelen/') || pathname.startsWith('/speler/')) audio.current?.pause()
  }, [pathname])

  const speel = (nieuw: Spoor[], vanaf: number) => { setFout(''); setLijst(nieuw); setNu(vanaf) }
  const ga = (i: number) => { setFout(''); if (i >= 0 && i < lijst.length) setNu(i) }
  const wisselAutoplay = (aan: boolean) => {
    setAutoplay(aan)
    zetKoekje('reelstreamer_muziek_autoplay', aan ? 'aan' : 'uit')
    if (aanmelding?.accountsAan && aanmelding.aangemeld)
      void haal<void>('/api/ik/plugins/muziek/voorkeuren', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ waarden: { autoplay: aan } }) })
        .then(() => cache.invalidateQueries({ queryKey: ['mijn-pluginvoorkeur', 'muziek'] }))
        .catch(() => setFout(vertaalTaal('auto.autoplayvoorkeur_kon_niet_worden_opgeslagen_776d2c21')))
  }

  // Speelt het niet rechtstreeks (ingepakt), dan eerst uitpakken; anders de reden van de server tonen.
  const mislukt = async (spoor: Spoor) => {
    try {
      const adres = await bestandAdres(spoor.nzbId, spoor.bestand, setStap)
      if (adres === spoor.src || spoor.src !== spoor.id) throw new Error('Je browser kan dit nummer niet afspelen. Download het met ⬇.')
      setLijst((l) => l.map((s) => (s.id === spoor.id ? { ...s, src: adres } : s)))
    } catch (e) {
      setFout((e as Error).message)
    } finally {
      setStap('')
    }
  }

  return (
    <MuziekContext.Provider value={{ huidig, speel }}>
      {children}
      {huidig && (
        <>
          {/* ruimte zodat de balk de onderkant van de pagina niet bedekt */}
          <div style={{ height: '5rem' }} />
          <Card className="muziekbalk shadow position-fixed bottom-0 start-50 translate-middle-x mb-2" style={{ width: 'min(60rem, calc(100% - 1rem))', zIndex: 1040 }}>
            <Card.Body className="py-2">
              {stap && <Alert variant="info" className="py-1 mb-2" role="status">{stap}</Alert>}
              {fout && <Alert variant="danger" className="py-1 mb-2">{fout}</Alert>}
              <div className="d-flex align-items-center gap-2">
                <img src={huidig.hoes} alt="" width={40} height={40} className="rounded flex-shrink-0" style={{ objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} onLoad={(e) => { e.currentTarget.style.visibility = 'visible' }} />
                <span className="text-truncate fw-bold d-none d-md-block" style={{ maxWidth: '16rem' }} title={huidig.titel}>{huidig.titel}</span>
                <Button size="sm" variant="outline-secondary" aria-label={vertaalTaal('auto.vorig_nummer_f80fc330')} disabled={nu === 0} onClick={() => ga(nu - 1)}>⏮</Button>
                <audio ref={koppelAudio} key={huidig.src} className="flex-grow-1" style={{ minWidth: 0 }} controls autoPlay={autoplay} src={huidig.src} onTimeUpdate={(e) => { if (huidig.voorbeeldSec && e.currentTarget.currentTime >= huidig.voorbeeldSec) { e.currentTarget.pause(); setLijst([]); setNu(0) } }} onEnded={() => { if (autoplay) ga(nu + 1) }} onError={() => void mislukt(huidig)} />
                <Button size="sm" variant={autoplay ? "success" : "outline-secondary"} aria-pressed={autoplay} onClick={() => wisselAutoplay(!autoplay)}>{vertaalTaal('auto.autoplay_0af0c568')} {autoplay ? vertaalTaal('auto.aan_3745d81b') : vertaalTaal('auto.uit_4cc7cd9d')}</Button>
                <Button size="sm" variant="outline-secondary" aria-label={vertaalTaal('auto.volgend_nummer_8782bcc0')} disabled={nu >= lijst.length - 1} onClick={() => ga(nu + 1)}>⏭</Button>
                <Button size="sm" variant="outline-secondary" aria-label={vertaalTaal('auto.muziekspeler_sluiten_b79ff443')} title={vertaalTaal('auto.stoppen_7c3f0a30')} onClick={() => { setLijst([]); setNu(0) }}>✕</Button>
              </div>
            </Card.Body>
          </Card>
        </>
      )}
    </MuziekContext.Provider>
  )
}

export default MuziekProvider
