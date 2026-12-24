// De lijstweergave van het overzicht: één regel per spot, met dezelfde knoppen als de kaart.
import { vertaalTaal } from '@/taal'
import { Link, useSearchParams } from 'react-router'
import { Badge, Button, Card, Dropdown, Form, Table } from 'react-bootstrap'
import type { SpotWeergaveInstellingen } from '@/views/spots/filterState/weergaveInstellingen'
import { datum, grootte, soort } from './soort'
import type { FilmInfo, Spot } from './types'
import { useNzbActie } from './useNzbActie'
import { waarschuw } from './waarschuw'
import SpotDownloadKnoppen from './SpotDownloadKnoppen'
import PluginActieKnoppen from '@/onderdelen/PluginActieKnoppen'
import { Fragment, useEffect, useRef, type ReactNode } from 'react'
import Sortable from 'sortablejs'
import { isNieuweSpot } from './spotNieuw'
import type { Gemengd } from './lokaal'
import { LokaalRij } from './LokaalKaart'
import { torrentGrootte, type TorrentTreffer } from '../torznab-search/gegevens'
import { afspeelbaarMet } from '@/onderdelen/afspeelbaar'

// Extra kolommen die je zelf aan de lijst kunt toevoegen.
const EXTRA: { id: string; naam: string; waarde: (spot: Spot) => string | number }[] = [
  { id: 'categorie', naam: 'Categorie', waarde: (s) => soort(s).naam },
  { id: 'resolutie', naam: 'Resolutie', waarde: (s) => /2160p|1080p|720p|576p|480p/i.exec(s.titel)?.[0].toLowerCase() ?? '' },
  { id: 'versies', naam: 'Versies', waarde: (s) => s.versies ?? 1 },
  { id: 'tag', naam: 'Tag', waarde: (s) => s.tag ?? '' },
  { id: 'spottercijfer', naam: 'Cijfer spotters', waarde: (s) => s.waardering?.toLocaleString('nl-NL', { maximumFractionDigits: 1 }) ?? '' },
]
const STANDAARDKOLOMMEN = [['imdb', 'Cijfer'], ['reacties', 'Reacties'], ['grootte', 'Grootte'], ['afzender', 'Spotter'], ['datum', 'Datum']] as const

// De kolommen tussen Titel en de knoppen; je sleept ze in een eigen volgorde.
const VOLGORDE: string[] = [...STANDAARDKOLOMMEN.map(([id]) => id), ...EXTRA.map((k) => k.id)]

function cel(kolom: string, spot: Spot, info: FilmInfo | null): ReactNode {
  switch (kolom) {
    case 'imdb': return info?.waardering ? <Badge bg="warning" text="dark">★ {info.waardering.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}</Badge> : null
    case 'reacties': return spot.reacties || ''
    case 'grootte': return grootte(spot.grootte)
    case 'afzender': return spot.poster
    case 'datum': return datum(spot.datum)
    default: return EXTRA.find((k) => k.id === kolom)?.waarde(spot)
  }
}
const celKlasse = (kolom: string) => (kolom === 'reacties' || kolom === 'grootte' ? 'text-end text-nowrap' : kolom === 'afzender' ? 'text-break' : 'text-nowrap')

type RijProps = { kolommen: string[]; spot: Spot; info: FilmInfo | null; bewaard: boolean; favorieteSpotter: boolean; sab: boolean; wisselBewaard: (id: string) => void; wisselSpotter: (id: string) => void }

const Icoon = ({ naam, kleur }: { naam: string; kleur?: string }) => (
  <svg className="sa-icon kaart-icoon" style={kleur ? { color: kleur, stroke: kleur } : undefined} aria-hidden="true"><use href={`/icons/sprite.svg#${naam}`}></use></svg>
)

const Rij = ({ spot, info, bewaard, favorieteSpotter, sab, wisselBewaard, wisselSpotter, kolommen }: RijProps) => {
  const { doe, bezig, melding } = useNzbActie(spot.messageId)
  const s = soort(spot)
  // De titel kan een categorie tegenspreken (een tijdschrift bij Erotiek): dan toch geen "Afspelen".
  const titelSoort = afspeelbaarMet([], spot.titel)
  const video = ['Films', 'Series', 'Erotiek'].includes(s.naam) && titelSoort !== 'boek' && titelSoort !== 'muziek'
  const id = encodeURIComponent(spot.messageId)
  return (
    <tr>
      <td className="spotlijst-beeld">
        <img src={`/api/spots/${id}/afbeelding?breedte=200`} alt="" loading="lazy" onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />
      </td>
      <td className="text-break">
        <Link className="fw-bold" to={`/detail/${id}${spot.groep && (spot.versies ?? 0) > 1 ? vertaalTaal('auto.groep_waarde1_1fa1a213', { waarde1: encodeURIComponent(spot.groep) }) : ''}`}>{spot.titel}</Link>
        <div className="small text-muted">
          <Icoon naam={s.icoon} kleur={s.kleur} /> {s.naam}
          {isNieuweSpot(spot.datum) && <Badge bg="info" text="dark" className="ms-2">{vertaalTaal('auto.nieuw_a04b0bc3')}</Badge>}
          {(spot.versies ?? 0) > 1 && <Badge bg="secondary" className="ms-2">{spot.versies} {vertaalTaal('auto.versies_4989b836')}</Badge>}
          {melding && <span role="status" className="ms-2">{melding}</span>}
        </div>
        {info?.overview && <div className="small text-muted spotlijst-omschrijving">{info.overview}</div>}
      </td>
      {kolommen.map((k) => <td key={k} className={celKlasse(k)}>{cel(k, spot, info)}</td>)}
      <td className="text-end text-nowrap">
        <SpotDownloadKnoppen spot={spot} info={info} video={video} meld={(tekst) => waarschuw(spot.titel, tekst)} />
        {sab && <Button size="sm" className="me-1" variant="success" disabled={bezig} title={vertaalTaal('auto.naar_sabnzbd_3026856f')} onClick={() => void doe('sab')}>{vertaalTaal('auto.sab_26f6c001')}</Button>}
        <PluginActieKnoppen messageId={spot.messageId} categorie={spot.categorie} className="me-1" variant="success" />
        <Button size="sm" className="me-1" variant="outline-primary" disabled={bezig} title={vertaalTaal('auto.nzb_bestand_downloaden_94c9c7c2')} onClick={() => void doe('nzb')}>{vertaalTaal('auto.nzb_67be7e69')}</Button>
        <Button size="sm" variant={bewaard ? 'warning' : 'outline-secondary'} aria-pressed={bewaard} title={bewaard ? vertaalTaal('auto.geen_favoriet_meer_32d6ef91') : vertaalTaal('auto.favoriet_6945982b')} onClick={() => wisselBewaard(spot.messageId)}>★</Button>
        {spot.spotterId && <Button size="sm" className="ms-1" variant={favorieteSpotter ? 'warning' : 'outline-secondary'} aria-pressed={favorieteSpotter} title={favorieteSpotter ? vertaalTaal('auto.spotter_niet_meer_volgen_0fb8b336') : vertaalTaal('auto.spotter_als_favoriet_markeren_75bb23e5')} aria-label={vertaalTaal('auto.waarde1_poster_a0c4f971', { waarde1: favorieteSpotter ? vertaalTaal('auto.spotter_niet_meer_volgen_0fb8b336') : vertaalTaal('auto.spotter_als_favoriet_markeren_75bb23e5'), poster: spot.poster })} onClick={() => { if (spot.spotterId) wisselSpotter(spot.spotterId) }}>☆</Button>}
      </td>
    </tr>
  )
}

type Props = { lokaal?: Gemengd; torrents?: { treffer: TorrentTreffer; detail: string }[]; weergave: SpotWeergaveInstellingen; zetWeergave: (nieuw: SpotWeergaveInstellingen) => void; spots: Spot[]; info: Record<string, FilmInfo | null>; bewaard: Set<string>; favorieteSpotters: string[]; sab: boolean; wisselBewaard: (id: string) => void; wisselSpotter: (id: string) => void }

// Klikbare kolomkop: sorteert alle spots op de server; nog eens klikken keert de volgorde om.
const Kop = ({ veld, kolom, eerst = 'asc', rechts, children }: { kolom?: string; veld: string; eerst?: 'asc' | 'desc'; rechts?: boolean; children: string }) => {
  const [adres, zetAdres] = useSearchParams()
  const [nu, richting] = (adres.get('sorteer') ?? 'datum-desc').split('-')
  const actief = nu === veld
  const klik = () => {
    const nieuw = new URLSearchParams(adres)
    nieuw.set('sorteer', `${veld}-${actief ? (richting === 'asc' ? 'desc' : 'asc') : eerst}`)
    zetAdres(nieuw)
  }
  return (
    <th data-kolom={kolom} className={`${kolom ? "kolom" : ''}${rechts ? "text-end" : ''}`} title={kolom ? vertaalTaal('auto.sleep_om_te_verplaatsen_bd2054ba') : undefined} aria-sort={actief ? (richting === 'asc' ? "ascending" : "descending") : undefined}>
      <button type="button" className={`btn btn-link p-0 fw-bold text-nowrap text-decoration-none ${actief ? "text-primary" : "text-body"}`} title={vertaalTaal('auto.sorteren_op_waarde1_6930233b', { waarde1: children.toLowerCase() })} onClick={klik}>
        {children} <span aria-hidden="true" className={actief ? undefined : "opacity-25"}>{actief ? (richting === 'asc' ? '▲' : '▼') : '↕'}</span>
      </button>
    </th>
  )
}

const SpotTabel = ({ spots, info, bewaard, favorieteSpotters, sab, wisselBewaard, wisselSpotter, weergave, zetWeergave, lokaal, torrents }: Props) => {
  const velden = weergave.kaartvelden
  const gekozen = weergave.lijstkolommen ?? []
  const bewaardeVolgorde = weergave.kolomvolgorde ?? []
  const volgorde = [...bewaardeVolgorde.filter((k) => VOLGORDE.includes(k)), ...VOLGORDE.filter((k) => !bewaardeVolgorde.includes(k))]
  const kolommen = volgorde.filter((k) => (k in velden ? velden[k as keyof typeof velden] : gekozen.includes(k)))

  // Slepen aan een kolomkop; Sortable zet de kop terug, React tekent daarna de nieuwe volgorde.
  const kopregel = useRef<HTMLTableRowElement>(null)
  const laatste = useRef({ weergave, volgorde, zetWeergave })
  laatste.current = { weergave, volgorde, zetWeergave }
  useEffect(() => {
    if (!kopregel.current) return
    const sleep = Sortable.create(kopregel.current, {
      draggable: '.kolom',
      animation: 150,
      onEnd: ({ item, from, oldIndex, newIndex }) => {
        if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) return
        const zichtbaar = [...from.querySelectorAll<HTMLElement>('.kolom')].map((th) => th.dataset.kolom!)
        from.removeChild(item)
        from.insertBefore(item, from.children[oldIndex] ?? null)
        const nu = laatste.current
        let i = 0
        // Verborgen kolommen houden hun plek.
        nu.zetWeergave({ ...nu.weergave, kolomvolgorde: nu.volgorde.map((k) => (zichtbaar.includes(k) ? zichtbaar[i++] : k)) })
      },
    })
    return () => sleep.destroy()
  }, [])

  const kop = (k: string) => {
    if (k === 'grootte') return <Kop key={k} kolom={k} veld="grootte" eerst="desc" rechts>{vertaalTaal('auto.grootte_608818f5')}</Kop>
    if (k === 'afzender') return <Kop key={k} kolom={k} veld="afzender">{vertaalTaal('auto.spotter_86d7e948')}</Kop>
    if (k === 'datum') return <Kop key={k} kolom={k} veld="datum" eerst="desc">{vertaalTaal('auto.datum_56f3988c')}</Kop>
    const naam = STANDAARDKOLOMMEN.find(([id]) => id === k)?.[1] ?? EXTRA.find((e) => e.id === k)?.naam
    return <th key={k} data-kolom={k} className={`kolom text-nowrap${k === 'reacties' ? "text-end" : ''}`} title={vertaalTaal('auto.sleep_om_te_verplaatsen_bd2054ba')} style={{ cursor: 'move' }}>{naam}</th>
  }
  return (
  <Card className="shadow-sm">
    <Table hover responsive className="spotlijst align-middle mb-0">
      <thead>
        <tr ref={kopregel}>
          <th><span className="visually-hidden">{vertaalTaal('auto.afbeelding_20aed4e6')}</span></th>
          <Kop veld="titel">{vertaalTaal('auto.titel_09ea0d77')}</Kop>
          {kolommen.map(kop)}
          <th className="text-end">
            <Dropdown autoClose="outside" align="end">
              <Dropdown.Toggle size="sm" variant="outline-secondary">{vertaalTaal('auto.kolommen_a190eea3')}</Dropdown.Toggle>
              <Dropdown.Menu popperConfig={{ strategy: 'fixed' }} renderOnMount className="p-3 fw-normal text-start">
                {STANDAARDKOLOMMEN.map(([id, naam]) => <Form.Check key={id} type="switch" id={`kolom-${id}`} label={naam} checked={velden[id]} onChange={(e) => zetWeergave({ ...weergave, kaartvelden: { ...velden, [id]: e.target.checked } })} />)}
                <Dropdown.Divider />
                {EXTRA.map((k) => <Form.Check key={k.id} type="switch" id={`kolom-${k.id}`} label={k.naam} checked={gekozen.includes(k.id)} onChange={(e) => zetWeergave({ ...weergave, lijstkolommen: e.target.checked ? [...gekozen, k.id] : gekozen.filter((g) => g !== k.id) })} />)}
              </Dropdown.Menu>
            </Dropdown>
          </th>
        </tr>
      </thead>
      <tbody>
        {spots.map((spot) => <Fragment key={spot.messageId}>
          {lokaal?.voor.get(spot.messageId)?.map((l) => <LokaalRij key={l.soort + l.pad} bestand={l} kolommen={kolommen} />)}
          <Rij spot={spot} info={info[spot.messageId] ?? null} bewaard={bewaard.has(spot.messageId)} favorieteSpotter={spot.spotterId !== null && favorieteSpotters.includes(spot.spotterId)} sab={sab} wisselBewaard={wisselBewaard} wisselSpotter={wisselSpotter} kolommen={kolommen} />
        </Fragment>)}
        {lokaal?.einde.map((l) => <LokaalRij key={l.soort + l.pad} bestand={l} kolommen={kolommen} />)}
        {torrents?.map(({ treffer, detail }) => <tr key={detail}>
          <td className="spotlijst-beeld" />
          <td className="text-break">
            <Link className="fw-bold" to={detail}>{treffer.titel}</Link>
            <div className="small text-muted"><Badge bg="secondary">{vertaalTaal('auto.torrent_eb9280a5')}</Badge> {treffer.bron}{treffer.seeders != null && ` · ${treffer.seeders} seeders`}</div>
          </td>
          {kolommen.map(k => <td key={k} className={celKlasse(k)}>{k === 'grootte' ? torrentGrootte(treffer.grootte) : k === 'datum' && treffer.datum ? datum(treffer.datum) : ''}</td>)}
          <td />
        </tr>)}
      </tbody>
    </Table>
  </Card>
  )
}

export default SpotTabel
