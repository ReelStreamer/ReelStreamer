import { useEffect, useRef, useState } from 'react'
import { leesWeergave, toonSpot } from '@/views/spots/filterState/weergaveInstellingen'
import type { Categorie } from '@/api/typen'
import { useQueries } from '@tanstack/react-query'
import { api, ApiFout } from '@/api/client'
import { SUBFILTERS } from './filters'
import { alleenSpots, filterLokaal, meng, useLokaal } from './lokaal'
import { torrentDetailAdres, useTorznabZoeken } from '../torznab-search/zoeken'
import { useSabIngebouwd } from '@/onderdelen/pluginActies'
import { useBewaardeSpots, useBewaarSpot } from '@/onderdelen/bewaardeSpots'
import type { Spot } from './types'
import { leesFavorieteSpotters, schrijfFavorieteSpotters, wisselFavorieteSpotter } from './favorieteSpotters'
import { paginaMetPaginatoets } from './paginatoets'

export const CATEGORIEEN: Record<string, { naam: string; categorie: number; sub?: string }> = {
  beeld: { naam: 'Films', categorie: 0, sub: 'z0' },
  series: { naam: 'Series', categorie: 0, sub: 'z1' },
  boeken: { naam: 'Boeken', categorie: 0, sub: 'z2' },
  erotiek: { naam: 'Erotiek', categorie: 0, sub: 'z3' },
  muziek: { naam: 'Muziek', categorie: 1 },
  spellen: { naam: 'Spellen', categorie: 2 },
  applicaties: { naam: 'Apps', categorie: 3 },
}

async function json<T>(url: string, init?: RequestInit): Promise<T> {
  const antwoord = await fetch(url, init)
  if (!antwoord.ok) throw new Error(`De server antwoordde met ${antwoord.status}`)
  return antwoord.json() as Promise<T>
}

export function useSpotsPagina(adres: URLSearchParams) {
  const gekozen = CATEGORIEEN[adres.get('categorie') ?? '']
  const q = adres.get('q') ?? ''
  const perSerie = adres.get('categorie') === 'series' && adres.get('perSerie') === 'true'
  const [favorieteSpotters, setFavorieteSpotters] = useState(leesFavorieteSpotters)
  // Instellingen → Weergave; bij het openen van het scherm gelezen.
  const [weergave, setWeergave] = useState(leesWeergave)
  const sleutel = `${adres}|${weergave.gegroepeerd}|${favorieteSpotters.join(',')}`
  const categorieId = adres.get('categorie') as Categorie | null
  const subfilters = [...(categorieId && gekozen ? SUBFILTERS[categorieId] : []), ...SUBFILTERS.alles]
  const gekozenFilters = (adres.get('subfilters') ?? '').split(',')
  const actief = subfilters.filter((f) => gekozenFilters.includes(f.id))
  // Filters met een code gaan naar de server; de andere kijken naar de al geladen spots.
  // Filters zonder subcategoriecode zoekt de server in alle spots.
  const extra = actief.filter((f) => !f.code).map((f) => f.id).join(',')
  const autoLaden = weergave.autoLaden

  const [spots, setSpots] = useState<Spot[]>([])
  const [totaal, setTotaal] = useState(0)
  const [serieAantallen, setSerieAantallen] = useState<{ uniek: number; totaal: number } | null>(null)
  const [pagina, setPagina] = useState(1)
  const [bezig, setBezig] = useState(true)
  const [fout, setFout] = useState('')
  const bewaardeSpots = useBewaardeSpots()
  const bewaard = new Set(bewaardeSpots.data)
  const bewaarSpot = useBewaarSpot()
  const sab = useSabIngebouwd()
  const vorigeSleutel = useRef(sleutel)
  const onderkant = useRef<HTMLDivElement>(null)
  const meer = !bezig && !fout && spots.length > 0 && pagina * weergave.perPagina < totaal

  useEffect(() => {
    const blader = (event: KeyboardEvent) => {
      const doel = event.target
      if (event.defaultPrevented || (doel instanceof HTMLElement && (doel.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(doel.tagName)))) return
      const nieuw = paginaMetPaginatoets(event.key, pagina, meer)
      if (nieuw === pagina) return
      event.preventDefault()
      setPagina(nieuw)
    }
    window.addEventListener('keydown', blader)
    return () => window.removeEventListener('keydown', blader)
  }, [pagina, meer])

  // Komt de onderkant in de buurt, dan de volgende pagina ophalen.
  useEffect(() => {
    const doel = onderkant.current
    if (!autoLaden || !meer || !doel || !('IntersectionObserver' in window)) return
    const kijker = new IntersectionObserver(
      (items) => {
        if (!items.some((i) => i.isIntersecting)) return
        kijker.disconnect()
        setPagina((p) => p + 1)
      },
      { rootMargin: '800px' },
    )
    kijker.observe(doel)
    return () => kijker.disconnect()
  }, [meer, pagina, autoLaden])

  useEffect(() => {
    if (adres.get('categorie') !== 'series') return
    const afbreken = new AbortController()
    void json<{ uniek: number; totaal: number }>('/api/spots/series-aantallen', { signal: afbreken.signal }).then(setSerieAantallen).catch(() => {})
    return () => afbreken.abort()
  }, [adres.get('categorie')])

  useEffect(() => {
    // Andere categorie of zoekterm: opnieuw bij pagina 1 beginnen.
    if (vorigeSleutel.current !== sleutel) {
      vorigeSleutel.current = sleutel
      if (pagina !== 1) {
        setPagina(1)
        return
      }
    }
    const afbreken = new AbortController()
    const vraag = new URLSearchParams({ pagina: String(pagina), perPagina: String(weergave.perPagina), gegroepeerd: String(weergave.gegroepeerd) })
    if (gekozen) vraag.set('categorie', String(gekozen.categorie))
    if (perSerie) vraag.set('perSerie', 'true')
    if (extra) vraag.set('extra', extra)
    const codes = new Map<string, string[]>()
    for (const f of actief) if (f.code) codes.set(f.group!, [...(codes.get(f.group!) ?? []), f.code])
    const sub = [...(gekozen?.sub ? [gekozen.sub] : []), ...(!gekozen && adres.get('alleenSeries') === 'true' ? ['z1'] : []), ...[...codes.values()].map((c) => c.join('|'))]
    if (sub.length) vraag.set('sub', sub.join(','))
    if (q) vraag.set('q', q)
    for (const naam of ['veld', 'jaar', 'bewaard', 'poster', 'minimumCijfer', 'beginletter']) {
      const waarde = adres.get(naam)
      if (waarde) vraag.set(naam, waarde)
    }
    if (adres.get('favorieteSpotters') === 'true') vraag.set('spotterIds', favorieteSpotters.join(',') || '!')
    const [sorteer, richting] = (adres.get('sorteer') ?? 'datum-desc').split('-')
    vraag.set('sorteer', sorteer)
    vraag.set('oplopend', String(richting === 'asc'))
    setBezig(true)
    setFout('')
    if (pagina === 1) setSpots([])
    json<{ totaal: number; spots: Spot[] }>(`/api/spots?${vraag}`, { signal: afbreken.signal })
      .then((lijst) => {
        setTotaal(lijst.totaal)
        setSpots((oud) => (pagina === 1 ? lijst.spots : [...oud, ...lijst.spots]))
        setBezig(false)
      })
      .catch((e: Error) => {
        if (e.name === 'AbortError') return
        setFout('De spots konden niet worden geladen. Draait de server?')
        setBezig(false)
      })
    return () => afbreken.abort()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sleutel, pagina])

  const zichtbaar = spots.filter((s) => toonSpot(s, weergave))
  const rottenTomatoes = weergave.indeling === 'kaarten' && weergave.kaartvelden.rottenTomatoes
  const metadataIds = zichtbaar.filter((s) => s.categorie === 0).map((s) => s.messageId)
  const metadataVragen = useQueries({
    queries: Array.from({ length: Math.ceil(metadataIds.length / 50) }, (_, batch) => {
      const ids = metadataIds.slice(batch * 50, (batch + 1) * 50)
      return {
        queryKey: ['spot-info-overzicht', rottenTomatoes, ids],
        queryFn: ({ signal }: { signal: AbortSignal }) => api.spotsInfo(ids, rottenTomatoes, signal),
        retry: false,
        staleTime: 60_000,
      }
    }),
  })
  const info = Object.fromEntries(metadataVragen.flatMap((vraag) => (vraag.data ?? []).map((rij) => [rij.messageId, rij.info] as const)))

  const lokaleBestanden = useLokaal()
  // Pas mengen als de eerste pagina er is, anders springt de lijst.
  const lokaal = meng(zichtbaar, bezig && pagina === 1 ? [] : filterLokaal(lokaleBestanden ?? [], adres, weergave), adres.get('sorteer') ?? 'datum-desc', !bezig && pagina * weergave.perPagina >= totaal)
  const torrentSoort = categorieId === 'beeld' ? 'film' : categorieId === 'series' ? 'serie' : undefined
  const zoekTorrents = q.trim().length >= 2 && (!gekozen || torrentSoort !== undefined) && !alleenSpots(adres)
  const torrentZoekactie = useTorznabZoeken(q.trim(), zoekTorrents)
  const torrentTreffers = zoekTorrents ? torrentZoekactie.data?.resultaten ?? [] : []
  const torrents = torrentTreffers.flatMap((treffer, index) => {
    if (torrentSoort && treffer.soort && treffer.soort !== torrentSoort) return []
    return [{ treffer, detail: torrentDetailAdres(q.trim(), torrentTreffers, index) }]
  })
  const torrentBezig = zoekTorrents && torrentZoekactie.isFetching
  const torrentFout = torrentZoekactie.error
  const torrentNietBeschikbaar = torrentFout instanceof ApiFout && [404, 503].includes(torrentFout.status)
  const torrentMeldingen = zoekTorrents ? torrentFout && !torrentNietBeschikbaar
    ? ['Torrents konden niet worden opgehaald.']
    : torrentZoekactie.data?.fouten ?? [] : []
  const leeg = zichtbaar.length === 0 && lokaal.aantal === 0 && torrents.length === 0

  // Voor Vorige en Volgende op de detailpagina.
  const ids = zichtbaar.map((s) => s.messageId).join('\n')
  useEffect(() => {
    if (ids) sessionStorage.setItem('spotlijst', JSON.stringify(ids.split('\n')))
  }, [ids])

  const wisselBewaard = (id: string) => {
    bewaarSpot.mutate({ messageId: id, bewaren: !bewaard.has(id) })
  }

  const wisselSpotter = (id: string) => setFavorieteSpotters((huidig) => {
    const nieuw = wisselFavorieteSpotter(huidig, id)
    schrijfFavorieteSpotters(nieuw)
    return nieuw
  })

  return {
    gekozen, q, perSerie, favorieteSpotters, weergave, setWeergave, subfilters, totaal, serieAantallen, bezig, fout,
    bewaard, sab, meer, autoLaden, zichtbaar, info, lokaal, torrents, torrentBezig, torrentMeldingen, leeg, onderkant, pagina, setPagina, wisselBewaard, wisselSpotter,
  }
}
