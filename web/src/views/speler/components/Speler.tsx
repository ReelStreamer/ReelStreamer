import { vertaalTaal } from '@/taal'
import { useCallback, useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Dropdown } from 'react-bootstrap'
import { externeSpelers, useSpelerKeuze, systeem, type ExterneSpeler } from './externeSpelers'
import { haal } from '../../../api/client'
import { streamSleutel, type Aanmelding } from '../../../onderdelen/aanmelding'
import { api, ApiFout, DownloadGeenRuimte } from '../../../api/client'
import type { GeenRuimte, GevondenOndertitel, NzbInfo, Ondertitel, StreamMelding } from '../../../api/typen'
import type { SpelerContext } from '../../../onderdelen/route'
import { Voorbereiden } from './Voorbereiden'
import { verschuifOndertitels } from './verschuifOndertitels'
import { leesVensterMaten } from './vensterMaat'
import { onthoudVolume } from '../../../onderdelen/volume'
import { leesBufferSeconden, leesBufferSlim, leesLaadschermTransparantie } from './spelerWeergave'
import { BufferWachter } from './BufferWachter'
import { afspeelbaarMet } from '../../../onderdelen/afspeelbaar'
import Boeken from '../../detail/Boeken'
import Muziek from '../../detail/Muziek'
import { bewaarOndertitelVoorkeur, leesOndertitelVoorkeur, type OndertitelVoorkeur } from '../../../onderdelen/voorkeuren'
import { bouwOndertitelZoekvraag } from './onlineOndertitelZoekvraag'
import styles from './Speler.module.css'
import { UsenetBeschikbaarheid } from '../../../onderdelen/UsenetBeschikbaarheid'
import { usePluginVoorkeuren } from '../../../onderdelen/pluginVoorkeuren'

const GEEN_ONDERTITELS: Ondertitel[] = []

export function Speler({ releaseId, standalone = false, context, bestand, poster, naam }: { releaseId: string; standalone?: boolean; poster?: string; naam?: string; context?: SpelerContext; bestand?: string }) {
  const cache = useQueryClient()
  const [vensterMaten] = useState(leesVensterMaten)
  const [laden, setLaden] = useState(true)
  const [trailerActief, setTrailerActief] = useState(false)
  const [fout, setFout] = useState('')
  const [wachtwoordInvoer, setWachtwoordInvoer] = useState('')
  const [wachtwoord, setWachtwoord] = useState('')
  const [wachtwoordBron, setWachtwoordBron] = useState<'stream' | 'download' | null>(null)
  const [nzbBevatWachtwoord, setNzbBevatWachtwoord] = useState(false)
  const [reden, setReden] = useState('')
  const [geenRuimte, setGeenRuimte] = useState<GeenRuimte | null>(null)
  const [alternatiefBezig, setAlternatiefBezig] = useState(false)
  const [externTip, setExternTip] = useState(false)
  const [wachtwoordIngevoerd, setWachtwoordIngevoerd] = useState(false)
  const [ondertitelVoorkeur, setOndertitelVoorkeur] = useState(leesOndertitelVoorkeur)
  const [ondertitelKeuze, setOndertitelKeuze] = useState('uit')
  const [nzbInfo, setNzbInfo] = useState<NzbInfo | null>(null)
  const [onlineResultaten, setOnlineResultaten] = useState<GevondenOndertitel[]>([])
  const [onlineGeselecteerd, setOnlineGeselecteerd] = useState<GevondenOndertitel | null>(null)
  const [onlineActief, setOnlineActief] = useState(false)
  const [onlineFout, setOnlineFout] = useState('')
  const laatsteOndertitel = useRef<string | null>(null)
  const [omgezet, setOmgezet] = useState(false)
  const [mp4Start, setMp4Start] = useState(0)
  const [downloadOmgezet, setDownloadOmgezet] = useState(false)
  const videoRef = useRef<HTMLVideoElement>(null)
  const [videoElement, setVideoElement] = useState<HTMLVideoElement | null>(null)
  const [bufferSeconden] = useState(leesBufferSeconden)
  const [bufferSlim] = useState(leesBufferSlim)
  const koppelVideo = useCallback((video: HTMLVideoElement | null) => { videoRef.current = video; onthoudVolume(video); setVideoElement(video) }, [])
  const { keuze: spelerKeuze } = useSpelerKeuze()
  const downloadKey = ['download', releaseId] as const
  const status = useQuery({
    queryKey: downloadKey,
    queryFn: ({ signal }) => api.downloadStatus(releaseId, signal),
    retry: false,
    refetchInterval: q => q.state.data && !['klaar', 'fout'].includes(q.state.data.fase) ? 1500 : false,
  })
  const ondertitelQuery = useQuery({ queryKey: ['ondertitels', releaseId], queryFn: () => api.ondertitels(releaseId), retry: false })
  const refetchOndertitels = ondertitelQuery.refetch
  const ondertitels: Ondertitel[] = Array.isArray(ondertitelQuery.data) ? ondertitelQuery.data : GEEN_ONDERTITELS
  const pluginLijst = useQuery({ queryKey: ['plugins'], queryFn: api.plugins, retry: false, refetchOnWindowFocus: false })
  const trailerVoorkeur = usePluginVoorkeuren('trailer')
  const ondertitelPluginVoorkeur = usePluginVoorkeuren('ondertitels')
  const onlinePlugin = Array.isArray(pluginLijst.data) && pluginLijst.data.some(plugin => plugin.id === 'ondertitels')
  const trailerPlugin = Array.isArray(pluginLijst.data) && pluginLijst.data.some(plugin => plugin.id === 'trailer') && trailerVoorkeur.data?.waarden.tonen !== false
  const onlineZoeken = useMutation({
    mutationFn: async () => {
      const vraag = bouwOndertitelZoekvraag(context ?? {}, nzbInfo)
      const talen = ondertitelPluginVoorkeur.data?.waarden.talen
      if (typeof talen === 'string' && talen.trim()) vraag.talen = talen.trim()
      try { vraag.hash = (await api.movieHash(releaseId)).hash } catch { /* Zoeken kan ook zonder moviehash. */ }
      return api.onlineOndertitels(vraag)
    },
    onSuccess: resultaten => {
      const top = resultaten.slice(0, 10)
      setOnlineResultaten(top)
      setOnlineGeselecteerd(top[0] ?? null)
      setOnlineActief(top.length > 0)
      setOnlineFout('')
    },
    onError: error => {
      const status = error instanceof ApiFout ? error.status : 0
      setOnlineFout(status === 503 ? 'Ondertitelplugin niet actief of API-sleutel ontbreekt.' : status === 429 ? 'Daglimiet bereikt.' : error instanceof Error ? error.message : 'Online ondertitels zoeken is mislukt.')
      setOnlineResultaten([])
      setOnlineGeselecteerd(null)
      setOnlineActief(false)
    },
  })
  const starten = useMutation({
    mutationFn: (ww?: string) => api.downloadStart(releaseId, ww),
    onSuccess: data => { cache.setQueryData(downloadKey, data); setFout(''); setGeenRuimte(null) },
    onError: e => {
      if (e instanceof DownloadGeenRuimte) { setGeenRuimte(e.ruimte); setFout('') }
      else setFout(e instanceof Error ? e.message : 'Download starten is mislukt.')
    },
  })
  const verwijderen = useMutation({
    mutationFn: () => api.downloadVerwijderen(releaseId),
    onSuccess: () => { cache.setQueryData(downloadKey, null); window.location.hash = `/nzb/${encodeURIComponent(releaseId)}` },
    onError: e => setFout(e instanceof Error ? e.message : 'Download verwijderen is mislukt.'),
  })
  const gedownload = status.data?.fase === 'klaar'
  // Geen video maar een boek of muziek (verkeerd ingedeelde spot): dan de lezer of muzieklijst tonen.
  const soort = afspeelbaarMet(nzbInfo?.bestanden.map(b => b.naam) ?? [], context?.titel ?? naam ?? '')
  const anders = !bestand && (soort === 'boek' || soort === 'muziek') ? soort : null
  useEffect(() => { if (gedownload) void refetchOndertitels() }, [gedownload, refetchOndertitels])
  const bronUrl = api.streamUrl(releaseId, wachtwoord || undefined, bestand)
  // Bij een gekozen aflevering niet zomaar de standaardvideo van het pakket spelen.
  const uitgepakt = useQuery({ queryKey: ['download-bestanden', releaseId], queryFn: () => api.downloadBestanden(releaseId), enabled: gedownload && Boolean(bestand), retry: false })
  const gekozen = uitgepakt.data?.find((b) => b.naam.toLowerCase() === bestand?.split(/[\\/]/).pop()?.toLowerCase())
  const downloadUrl = !bestand ? api.downloadStreamUrl(releaseId) : gekozen ? api.downloadBestandUrl(releaseId, gekozen.nr) : uitgepakt.isPending ? '' : api.downloadStreamUrl(releaseId)
  const converteert = gedownload ? downloadOmgezet : omgezet
  const url = gedownload ? (downloadOmgezet ? api.downloadMp4Url(releaseId, mp4Start, gekozen?.nr) : downloadUrl) : omgezet ? api.mp4Url(releaseId, wachtwoord || undefined, mp4Start, bestand) : bronUrl

  useEffect(() => {
    let actief = true
    void api.nzb(releaseId).then(info => { if (actief) { setNzbInfo(info); setNzbBevatWachtwoord(info.wachtwoord) } }).catch(() => {})
    return () => { actief = false }
  }, [releaseId])

  useEffect(() => {
    const video = videoRef.current
    if (!video || ondertitels.length === 0) return
    const index = ondertitelVoorkeur.aan && ondertitelVoorkeur.taal !== 'uit'
      ? ondertitels.findIndex(ondertitel => ondertitel.taal === ondertitelVoorkeur.taal)
      : -1
    const keuze = index >= 0 ? ondertitels[index].id : 'uit'
    setOndertitelKeuze(keuze)
    if (index >= 0) laatsteOndertitel.current = keuze
  }, [url, ondertitels, ondertitelVoorkeur.aan, ondertitelVoorkeur.taal])

  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    const releaseIndex = ondertitelKeuze === 'uit' ? -1 : ondertitels.findIndex(ondertitel => ondertitel.id === ondertitelKeuze)
    for (let i = 0; i < video.textTracks.length; i++) {
      video.textTracks[i].mode = i < ondertitels.length
        ? i === releaseIndex ? 'showing' : 'disabled'
        : i === ondertitels.length && onlineActief ? 'showing' : 'disabled'
    }
  }, [url, ondertitels, ondertitelKeuze, onlineGeselecteerd, onlineActief])

  const kiesOndertitel = useCallback((keuze: string) => {
    setOndertitelKeuze(keuze)
    setOnlineActief(false)
    const index = keuze === 'uit' ? -1 : ondertitels.findIndex(ondertitel => ondertitel.id === keuze)
    if (index >= 0) laatsteOndertitel.current = keuze
    if (index < 0) {
      const voorkeur = { aan: false, taal: 'uit' as const }
      setOndertitelVoorkeur(voorkeur)
      bewaarOndertitelVoorkeur(voorkeur)
      return
    }
    const taal = ondertitels[index]?.taal
    if (taal === 'nl' || taal === 'en') {
      const voorkeur: OndertitelVoorkeur = { aan: true, taal }
      setOndertitelVoorkeur(voorkeur)
      bewaarOndertitelVoorkeur(voorkeur)
    }
  }, [ondertitels])

  const openLos = (venster: boolean) => {
    const adres = `${location.origin}${location.pathname}#/speler/${encodeURIComponent(releaseId)}${bestand ? `?bestand=${encodeURIComponent(bestand)}` : ''}`
    videoRef.current?.pause()
    window.open(adres, '_blank', venster ? 'popup,width=1100,height=760' : undefined)
  }
  // Speler weg (Sluiten, Escape of terug): de server wist de download als dat is ingesteld.
  useEffect(() => () => {
    void Promise.resolve(fetch(`/api/download/${encodeURIComponent(releaseId)}/gesloten`, { method: 'POST', keepalive: true })).catch(() => {})
  }, [releaseId])
  const sluit = useCallback(() => {
    if (standalone) window.close()
    else history.back()
  }, [standalone])
  useEffect(() => {
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !document.fullscreenElement) { event.preventDefault(); sluit() } }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [sluit])
  useEffect(() => {
    const toets = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.closest?.('input, textarea, select, [contenteditable="true"]')) return
      const video = videoRef.current
      if (!video) return
      const key = e.key.toLowerCase()
      if (key === ' ' || key === 'k') {
        e.preventDefault()
        if (video.paused) void video.play().catch(() => {})
        else video.pause()
      } else if (e.key === 'ArrowLeft' || key === 'j' || e.key === 'ArrowRight' || key === 'l') {
        e.preventDefault()
        video.currentTime = Math.max(0, video.currentTime + (e.key === 'ArrowLeft' ? -10 : key === 'j' ? -30 : e.key === 'ArrowRight' ? 10 : 30))
      } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault()
        video.volume = Math.max(0, Math.min(1, video.volume + (e.key === 'ArrowUp' ? .05 : -.05)))
      } else if (key === 'm') video.muted = !video.muted
      else if (key === 'f') {
        e.preventDefault()
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {})
        else void video.requestFullscreen?.().catch(() => {})
      } else if (key === 'c') {
        e.preventDefault()
        if (onlineGeselecteerd) {
          if (!onlineActief) setOndertitelKeuze('uit')
          setOnlineActief(actief => !actief)
        } else if (ondertitels.length) {
          const huidig = ondertitelKeuze === 'uit' ? -1 : ondertitels.findIndex(ondertitel => ondertitel.id === ondertitelKeuze)
          const eerder = laatsteOndertitel.current ? ondertitels.findIndex(ondertitel => ondertitel.id === laatsteOndertitel.current) : 0
          const volgend = huidig >= 0 ? -1 : Math.max(0, eerder)
          kiesOndertitel(volgend < 0 ? 'uit' : ondertitels[volgend].id)
        }
      }
    }
    window.addEventListener('keydown', toets)
    return () => window.removeEventListener('keydown', toets)
  }, [onlineActief, onlineGeselecteerd, ondertitelKeuze, ondertitels, kiesOndertitel])
  const videoFout = async () => {
    if (gedownload) {
      // Eerst vanaf schijf omzetten; lukt dat ook niet, dan pas een melding.
      if (!downloadOmgezet) { setFout(''); setMp4Start(0); setDownloadOmgezet(true); return }
      setFout(vertaalTaal('auto.de_gedownloade_video_kan_niet_worden_afgespeeld_gebr_f672c6b2')); setLaden(false); return
    }
    try {
      const r = await fetch(url, omgezet ? {} : { headers: { Range: 'bytes=0-0' } })
      if (!omgezet && r.ok) {
        await r.body?.cancel()
        setFout('')
        setOmgezet(true)
        setMp4Start(0)
      } else if (omgezet && r.ok) {
        await r.body?.cancel()
        setFout(vertaalTaal('auto.de_omgezette_video_kon_niet_worden_afgespeeld_gebrui_dc001407'))
      } else {
        const d = await r.json() as StreamMelding
        if (d.wachtwoordNodig) {
          setWachtwoordBron('stream')
          setFout(d.melding || 'Dit archief heeft een wachtwoord.')
          setWachtwoordInvoer('')
        } else if (r.status === 501) {
          setFout(vertaalTaal('auto.ffmpeg_ontbreekt_op_de_server_gebruik_open_in_vlc_c56c943e'))
        } else {
          setFout(d.melding || 'Je browser kan dit formaat niet afspelen — gebruik Open in VLC.')
          // Niet te streamen (gecomprimeerd, 7z, ZIP): meteen eerst downloaden, daarna speelt hij vanzelf.
          // !status.data voorkomt dat dit blijft herhalen zodra de download eenmaal gestart is; starten.isPending
          // voorkomt overlappende pogingen zolang de eerste nog niet is teruggekomen.
          if (!omgezet && r.status === 409 && !status.data && !starten.isPending) { setReden(d.melding || ''); setFout(''); starten.mutate(wachtwoord || undefined) }
        }
      }
    } catch { setFout(vertaalTaal('auto.je_browser_kan_dit_formaat_niet_afspelen_gebruik_ope_260121d0')) }
    setLaden(false)
  }
  const probeerWachtwoord = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!wachtwoordInvoer.trim()) return
    const ww = wachtwoordInvoer
    setFout('')
    setLaden(true)
    setWachtwoord(ww)
    setWachtwoordIngevoerd(true)
    setOmgezet(false)
    setMp4Start(0)
    if (wachtwoordBron === 'download' || (status.data?.fase === 'fout' && status.data.wachtwoordNodig)) starten.mutate(ww)
    setWachtwoordBron(null)
  }
  const vraagWachtwoord = wachtwoordBron !== null || (status.data?.fase === 'fout' && status.data.wachtwoordNodig)
  const downloadLoopt = status.data && !['klaar', 'fout'].includes(status.data.fase)
  const downloadFout = status.data?.fase === 'fout' ? status.data.melding : null
  const neemAlternatief = async () => {
    if (!geenRuimte?.alternatief) return
    setAlternatiefBezig(true)
    setFout('')
    try {
      const nzb = await api.spotNzb(geenRuimte.alternatief.messageId)
      await api.downloadStart(nzb.id, wachtwoord || undefined)
      window.location.hash = `/afspelen/${encodeURIComponent(nzb.id)}`
    } catch (e) {
      if (e instanceof DownloadGeenRuimte) setGeenRuimte(e.ruimte)
      else setFout(e instanceof Error ? e.message : 'De kleinere versie starten is mislukt.')
    } finally { setAlternatiefBezig(false) }
  }
  const verspring = (seconden: number) => {
    const positie = videoRef.current?.currentTime ?? 0
    setMp4Start(Math.max(0, Math.floor(mp4Start + positie + seconden)))
    setLaden(true)
  }

  const verschuiving = converteert ? mp4Start : 0
  const extern = new URL(api.streamUrl(releaseId, wachtwoord || undefined, bestand), location.origin).toString()
  const toonTip = () => { setExternTip(false); window.setTimeout(() => setExternTip(true), 1500) }
  // VLC en andere spelers hebben je aanmelding niet; met accounts aan krijgt het adres een sleutel voor alleen deze video.
  const externAdres = async () => {
    const adres = new URL(extern)
    const aanmelding = await cache.fetchQuery({ queryKey: ['aanmelding'], queryFn: () => haal<Aanmelding>('/api/aanmelden/status') })
    if (aanmelding.accountsAan) {
      adres.searchParams.set('sleutel', (await streamSleutel(releaseId)).sleutel)
    }
    return adres.toString()
  }
  const metAdres = (doe: (adres: string) => void | Promise<void>) => void externAdres().then(doe).catch((e: unknown) => setFout(e instanceof Error ? e.message : 'Het streamadres maken is mislukt.'))
  const op = systeem()
  const spelers = externeSpelers(spelerKeuze, op).filter(s => s.zichtbaar)
  const openIn = (speler: ExterneSpeler) => {
    // De film gaat verder in de andere speler, dus hier pauzeren.
    videoRef.current?.pause()
    metAdres(adres => {
    const app = speler.link(adres, op)
    if (app) { window.location.href = app; return }
    const link = document.createElement('a')
    const regel = (tekst: string) => tekst.replace(/[\r\n]+/g, ' ')
    const stream = new URL(adres)
    const geselecteerd = ondertitelKeuze === 'uit' ? null : ondertitels.find(ondertitel => ondertitel.id === ondertitelKeuze)
    const ondertitelUrl = geselecteerd ? new URL(geselecteerd.url, location.origin) : null
    if (ondertitelUrl) {
      for (const naam of ['sleutel', 'wachtwoord']) {
        const waarde = stream.searchParams.get(naam)
        if (waarde) ondertitelUrl.searchParams.set(naam, waarde)
      }
    }
    const regels = ['#EXTM3U', `#EXTINF:-1,${regel(titel)}`]
    if (ondertitelUrl) regels.push(`#EXTVLCOPT:sub-file=${ondertitelUrl}`)
    regels.push(adres, '')
    link.href = URL.createObjectURL(new Blob([regels.join('\n')], { type: 'audio/x-mpegurl' }))
    link.download = `${regel(titel).replace(/[\\/:*?"<>|]+/g, ' ').trim().slice(0, 120) || 'video'}.m3u`
    link.click()
    window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
    toonTip()
  })
  }
  const kopieer = () => metAdres(async adres => {
    try { await navigator.clipboard.writeText(adres); setFout(vertaalTaal('auto.gekopieerd_eb9c4e58')) }
    catch { setFout(vertaalTaal('auto.kopieren_is_niet_beschikbaar_in_deze_browser_8f8f4714')) }
  })
  const gb = (bytes: number) => (bytes / 1024 ** 3).toLocaleString('nl-NL', { minimumFractionDigits: 1, maximumFractionDigits: 1 })
  const titel = naam ? naam : context?.titel ? `${context.titel}${context.jaar ? ` (${context.jaar})` : ''}` : nzbInfo?.titel ?? nzbInfo?.bestanden[0]?.naam ?? 'Afspelen'
  const bezig = Boolean(downloadLoopt) || starten.isPending
  const klem = vraagWachtwoord || Boolean(geenRuimte) || status.data?.fase === 'fout'
  const mislukt = status.data?.fase === 'fout' && !vraagWachtwoord
  const voorbereiden = trailerActief || !gedownload && (bezig || klem || laden || Boolean(fout && fout !== 'Gekopieerd'))
  // Tijdens downloaden of een vraag bestaat er nog niets om af te spelen.
  const geenVideo = !gedownload && (bezig || klem || Boolean(reden && !status.data))
  // De zwarte achtergrond volgt dezelfde doorzichtigheid als het laadscherm; de inhoud schaalt mee met de spelergrootte.
  const spelerMaat = {
    '--speler-alpha': 1 - leesLaadschermTransparantie() / 100, '--speler-hoogte': `${vensterMaten.speler}vh`,
    ...(vensterMaten.speler === 100 ? {} : {
      inset: '50% auto auto 50%', width: `${vensterMaten.speler}vw`, height: `${vensterMaten.speler}vh`,
      transform: 'translate(-50%, -50%)', borderRadius: '12px',
    }),
  } as CSSProperties

  return <div className={styles.scherm} style={spelerMaat} data-bs-theme="dark" role="dialog" aria-modal="true" aria-label={vertaalTaal('auto.videospeler_a6531f49')}>
    <header className={styles.kop}>
      <span className={styles.titel}>{titel}</span>
      {ondertitels.length > 0 && <select className={styles.knop} aria-label={vertaalTaal('auto.ondertitels_e0f24a36')} value={ondertitelKeuze} onChange={e => kiesOndertitel(e.target.value)}>
        <option value="uit">{vertaalTaal('auto.cc_uit_551e7014')}</option>
        {ondertitels.map(ondertitel => <option key={ondertitel.id} value={ondertitel.id}>{vertaalTaal('auto.cc_2cd0228a')} {ondertitel.label}</option>)}
      </select>}
      {converteert && <div className="btn-group btn-group-sm" aria-label={vertaalTaal('auto.zoekpositie_1b0c8307')} title={vertaalTaal('auto.omgezet_voor_de_browser_3fb16519')}>
        <button className="btn btn-secondary" onClick={() => verspring(-30)}>{vertaalTaal('auto.30_s_8caa9093')}</button>
        <button className="btn btn-secondary" onClick={() => verspring(30)}>{vertaalTaal('auto.30_s_ab07b150')}</button>
        <button className="btn btn-secondary" onClick={() => verspring(300)}>{vertaalTaal('auto.5_min_95a82b91')}</button>
      </div>}
      <Dropdown align="end">
        <Dropdown.Toggle as="button" className={styles.knop} aria-label={vertaalTaal('auto.meer_opties_666f5bf0')}>{vertaalTaal('auto.meer_f1b4a69c')}</Dropdown.Toggle>
        <Dropdown.Menu>
          {spelers.map(speler => <Dropdown.Item key={speler.id} onClick={() => openIn(speler)}>{speler.id === 'm3u' ? speler.naam : vertaalTaal('auto.open_in_naam_92f65069', { naam: speler.naam })}</Dropdown.Item>)}
          <Dropdown.Item onClick={kopieer}>{vertaalTaal('auto.kopieer_streamadres_20ab0511')}</Dropdown.Item>
          {!standalone && <Dropdown.Item onClick={() => openLos(true)}>{vertaalTaal('auto.nieuw_venster_c80b4316')}</Dropdown.Item>}
          {!standalone && <Dropdown.Item onClick={() => openLos(false)}>{vertaalTaal('auto.nieuw_tabblad_340e764b')}</Dropdown.Item>}
          {onlinePlugin && <Dropdown.Item onClick={() => { setOnlineFout(''); onlineZoeken.mutate() }} disabled={onlineZoeken.isPending}>{onlineZoeken.isPending ? vertaalTaal('auto.online_zoeken_d2b7dc4c') : vertaalTaal('auto.ondertitels_online_zoeken_6a4b50b3')}</Dropdown.Item>}
          {(gedownload || status.data?.fase === 'fout' || downloadLoopt) && <Dropdown.Item className="text-danger" onClick={() => verwijderen.mutate()} disabled={verwijderen.isPending}>{downloadLoopt ? vertaalTaal('auto.download_stoppen_10c046ae') : vertaalTaal('auto.download_verwijderen_f4399aa6')}</Dropdown.Item>}
        </Dropdown.Menu>
      </Dropdown>
      <button className={styles.knop} onClick={sluit}>{vertaalTaal('auto.sluiten_dea9c854')}</button>
    </header>

    {externTip && <p className={styles.melding} role="status">{vertaalTaal('auto.open_het_gedownloade_m3u_bestand_om_de_speler_te_sta_a11e49ac')}</p>}
    {fout === 'Gekopieerd' && <p className={styles.melding} role="status">{vertaalTaal('auto.gekopieerd_eb9c4e58')}</p>}
    {onlineFout && <p className={styles.melding} role="alert">{onlineFout} {onlineFout.startsWith('Ondertitelplugin') && <a href="#/plugins">{vertaalTaal('auto.naar_plugins_4b68af07')}</a>}</p>}
    {onlineResultaten.length > 0 && <div className={`list-group ${styles.resultaten}`} aria-label={vertaalTaal('auto.online_ondertitelresultaten_758c3b59')}>
      {onlineResultaten.map((resultaat, index) => <button key={resultaat.id} type="button" className={`list-group-item list-group-item-action py-1 ${onlineGeselecteerd?.id === resultaat.id ? "active" : ''}`} aria-pressed={onlineGeselecteerd?.id === resultaat.id} onClick={() => { setOnlineGeselecteerd(resultaat); setOnlineActief(true) }}>
        {resultaat.taal} · {resultaat.naam} · {resultaat.downloads.toLocaleString('nl-NL')} {vertaalTaal('auto.downloads_bab2a23e')}
        {resultaat.hashKlopt && <span className="badge bg-success ms-2">{vertaalTaal('auto.past_precies_0ccaf6d4')}</span>}{resultaat.slechthorend && <span className="badge bg-secondary ms-2">{vertaalTaal('auto.sdh_1eff022e')}</span>}
        {index === 0 && <span className="badge bg-primary ms-2">{vertaalTaal('auto.beste_match_895299b3')}</span>}
      </button>)}
    </div>}

    <main className={styles.vlak}>
      {anders && nzbInfo && <div className={styles.andersoortig}>
        <h2>{anders === 'boek' ? vertaalTaal('auto.dit_is_geen_film_maar_een_boek_1c954dcd') : vertaalTaal('auto.dit_is_geen_film_maar_muziek_22b69ef1')}</h2>
        {anders === 'boek' ? <Boeken nzb={nzbInfo} hoes={poster ?? ''} laden={false} mislukt={false} /> : <Muziek nzb={nzbInfo} hoes={poster ?? ''} laden={false} mislukt={false} />}
      </div>}
      {!anders && !geenVideo && !trailerActief && <video ref={koppelVideo} key={url} className={styles.video} src={url} controls autoPlay={!bufferSeconden} preload="auto" onCanPlay={() => { setLaden(false); if (wachtwoordIngevoerd) setWachtwoordIngevoerd(false) }} onError={() => void videoFout()}>
        {ondertitels.map(ondertitel => <track ref={verschuifOndertitels(verschuiving)} key={ondertitel.id} kind="subtitles" src={api.ondertitelUrl(releaseId, ondertitel)} srcLang={ondertitel.taal ?? undefined} label={ondertitel.label} default={ondertitelKeuze === ondertitel.id} />)}
        {onlineGeselecteerd && <track ref={verschuifOndertitels(verschuiving)} key={`online-${onlineGeselecteerd.id}`} kind="subtitles" src={api.onlineOndertitelUrl(onlineGeselecteerd.id)} srcLang={onlineGeselecteerd.taal} label={vertaalTaal('auto.taal_naam_8f4d4ef7', { taal: onlineGeselecteerd.taal, naam: onlineGeselecteerd.naam })} default={onlineActief} />}
      </video>}
      <BufferWachter video={videoElement} seconden={bufferSeconden} slim={bufferSlim} />

      {!anders && voorbereiden && <Voorbereiden titel={titel} poster={poster} status={status.data ?? null} reden={reden} laden={laden && !geenVideo} stil={mislukt || Boolean(fout && fout !== 'Gekopieerd')} releaseId={releaseId} tmdbId={context?.tmdb} trailersAan={trailerPlugin} onTrailerActief={setTrailerActief}>
        {vraagWachtwoord && <form onSubmit={probeerWachtwoord} className="mb-3">
          <label className="form-label" htmlFor="rar-wachtwoord">{vertaalTaal('auto.dit_archief_heeft_een_wachtwoord_vul_het_in_om_opnie_3b787d30')}</label>
          <div className="input-group" style={{ maxWidth: '28rem' }}>
            <input id="rar-wachtwoord" className="form-control" type="password" autoComplete="current-password" value={wachtwoordInvoer}
              onChange={e => setWachtwoordInvoer(e.target.value)} autoFocus />
            <button type="submit" className="btn btn-success" disabled={!wachtwoordInvoer.trim() || starten.isPending}>{vertaalTaal('auto.afspelen_e7ed44a7')}</button>
          </div>
        </form>}
        {fout && fout !== 'Gekopieerd' && <div className="alert alert-danger py-2" role="alert">{fout} {fout.includes('newsserver') && <a href="#/instellingen">{vertaalTaal('auto.naar_instellingen_da0f5deb')}</a>}</div>}
        {downloadFout && !vraagWachtwoord && <div className="alert alert-danger py-2" role="alert">{downloadFout}</div>}
        {geenRuimte && <div className="alert alert-warning" role="alert">
          <p>{geenRuimte.melding} {vertaalTaal('auto.vrij_18fc4944')} {gb(geenRuimte.vrij)} {vertaalTaal('auto.gb_nodig_bfeda12a')} {gb(geenRuimte.nodig)} {vertaalTaal('auto.gb_dee96e66')}</p>
          {geenRuimte.alternatief
            ? <button className="btn btn-sm btn-success" onClick={() => void neemAlternatief()} disabled={alternatiefBezig}>{alternatiefBezig ? vertaalTaal('auto.kleinere_versie_ophalen_02327c57') : vertaalTaal('auto.neem_titel_waarde2_gb_2e79cb88', { titel: geenRuimte.alternatief.titel, waarde2: gb(geenRuimte.alternatief.grootte) })}</button>
            : <p className="mb-0">{vertaalTaal('auto.er_is_geen_kleinere_versie_die_past_maak_ruimte_vrij_d015a6d1')}</p>}
        </div>}
        {status.data?.fase === 'fout' && !vraagWachtwoord && <button className="btn btn-primary mb-3" onClick={() => starten.mutate(wachtwoord || undefined)} disabled={starten.isPending}>{vertaalTaal('auto.opnieuw_proberen_9cfe9e0d')}</button>}
        {nzbBevatWachtwoord && <p className="small">{vertaalTaal('auto.deze_nzb_bevat_een_wachtwoord_de_server_probeert_dat_245efeb5')}</p>}
        {mislukt && <UsenetBeschikbaarheid key={releaseId} nzbId={releaseId} />}
      </Voorbereiden>}
    </main>
  </div>
}
