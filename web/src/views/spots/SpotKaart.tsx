import { vertaalTaal } from '@/taal'
import { useState, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router'
import { Badge, Button, Card } from 'react-bootstrap'
import { api } from '@/api/client'
import type { FilmInfo, Spot } from './types'
import { datum, grootte, soort } from './soort'
import { useNzbActie } from './useNzbActie'
import { waarschuw } from './waarschuw'
import PluginActieKnoppen from '@/onderdelen/PluginActieKnoppen'
import SpotDownloadKnoppen from './SpotDownloadKnoppen'
import type { SpotWeergaveInstellingen } from '@/views/spots/filterState/weergaveInstellingen'
import { isNieuweSpot } from './spotNieuw'
import { afspeelbaarMet } from '@/onderdelen/afspeelbaar'

const Icoon = ({ naam }: { naam: string }) => (
  <svg className="sa-icon kaart-icoon" aria-hidden="true">
    <use href={`/icons/sprite.svg#${naam}`}></use>
  </svg>
)

type Props = {
  spot: Spot
  info: FilmInfo | null
  bewaard: boolean
  favorieteSpotter: boolean
  sab: boolean
  wisselBewaard: (id: string) => void
  wisselSpotter: (id: string) => void
  velden: SpotWeergaveInstellingen['kaartvelden']
  verborgenKnoppen?: string[]
}

const SpotKaart = ({ spot, info, bewaard, favorieteSpotter, sab, wisselBewaard, wisselSpotter, velden, verborgenKnoppen }: Props) => {
  // De kaart volgt de verhouding van de afbeelding, zodat elke rij vol staat.
  const [verhouding, setVerhouding] = useState(0.7)
  const [geenBeeld, setGeenBeeld] = useState(false)
  const { naam, icoon, kleur } = soort(spot)
  // De titel kan een categorie tegenspreken (een tijdschrift bij Erotiek, een e-book bij Films): dan toch geen "Afspelen".
  const titelSoort = afspeelbaarMet([], spot.titel)
  const video = ['Films', 'Series', 'Erotiek', 'Boeken'].includes(naam) && titelSoort !== 'boek' && titelSoort !== 'muziek'
  const id = encodeURIComponent(spot.messageId)

  const { doe, bezig, melding } = useNzbActie(spot.messageId)

  const navigeer = useNavigate()
  const [openen, setOpenen] = useState(false)
  const speel = async () => {
    setOpenen(true)
    try {
      const nzb = await api.spotNzb(spot.messageId)
      // Echte bestandsnamen kloppen beter dan de titel: een tijdschrift zit vaak als .pdf/.cbr in het archief.
      const echteSoort = afspeelbaarMet(nzb.bestanden.map((b) => b.naam), spot.titel)
      if (echteSoort === 'boek' || echteSoort === 'muziek') { void navigeer(`/detail/${id}?tab=${echteSoort === 'boek' ? 'boeken' : 'muziek'}`); return }
      const params = new URLSearchParams({ titel: info?.titel ?? spot.titel, spot: spot.messageId, naam: spot.titel })
      if (info?.jaar) params.set('jaar', String(info.jaar))
      void navigeer(`/afspelen/${encodeURIComponent(nzb.id)}?${params}`)
    } catch (e) {
      waarschuw(spot.titel, (e as Error).message)
      setOpenen(false)
    }
  }

  return (
    <Card className="spotkaart text-white" style={{ '--v': verhouding, '--kleur': kleur } as CSSProperties}>
      {geenBeeld ? (
        <div className="spotkaart-leeg" aria-hidden="true"><Icoon naam={icoon} /></div>
      ) : (
        <Card.Img
          src={`/api/spots/${id}/afbeelding?breedte=400`}
          alt=""
          loading="lazy"
          onLoad={(e) => {
            const { naturalWidth: b, naturalHeight: h } = e.currentTarget
            if (b && h) setVerhouding(Math.min(1.8, Math.max(0.65, b / h)))
          }}
          onError={() => setGeenBeeld(true)}
        />
      )}
      {velden.speel && video && (
        <button type="button" className="kaart-speelknop" disabled={openen} title={vertaalTaal('auto.afspelen_e7ed44a7')} aria-label={vertaalTaal('auto.titel_afspelen_de6d6bd9', { titel: spot.titel })} onClick={(e) => { e.preventDefault(); e.stopPropagation(); void speel() }}>
          ▶
        </button>
      )}
      <Card.ImgOverlay className="d-flex flex-column p-2">
        <Link to={`/detail/${id}${spot.groep && (spot.versies ?? 0) > 1 ? vertaalTaal('auto.groep_waarde1_1fa1a213', { waarde1: encodeURIComponent(spot.groep) }) : ''}`} className="stretched-link" aria-label={vertaalTaal('auto.open_titel_ce3cab17', { titel: spot.titel })} />
        <div className="d-flex align-items-start gap-1">
          <Badge bg="dark" aria-hidden="true"><Icoon naam={icoon} /></Badge>
          {isNieuweSpot(spot.datum) && <Badge bg="info" text="dark" title={vertaalTaal('auto.binnen_de_afgelopen_24_uur_geplaatst_59f5a6ee')}>{vertaalTaal('auto.nieuw_a04b0bc3')}</Badge>}
          {(spot.versies ?? 0) > 1 && <Badge bg="dark">{spot.versies} {vertaalTaal('auto.versies_4989b836')}</Badge>}
          {velden.grootte && <Badge bg="dark" className="ms-auto">{grootte(spot.grootte)}</Badge>}
        </div>
        <div className="spotkaart-cijfers d-flex flex-wrap align-items-center gap-1 mt-2 mb-auto">
          {velden.reacties && (spot.reacties ?? 0) > 0 && <Badge bg="danger" pill title={vertaalTaal('auto.reacties_4289acd7')}><Icoon naam="message-circle" /> {spot.reacties}</Badge>}
          {velden.rottenTomatoes && info?.rottenTomatoes != null && (
            <Badge bg="danger" title={vertaalTaal('auto.rotten_tomatoes_critici_7fbf2043')} aria-label={vertaalTaal('auto.rotten_tomatoes_critici_rottentomatoes_71a4a6f2', { rottenTomatoes: info.rottenTomatoes })}>
              <span aria-hidden="true">🍅</span> {info.rottenTomatoes}%
            </Badge>
          )}
          {velden.imdb && info?.waardering ? <Badge bg="warning" text="dark" className="ms-auto" title={vertaalTaal('auto.waardering_55960a43')}><Icoon naam="star" /> {info.waardering.toLocaleString('nl-NL', { maximumFractionDigits: 1 })}</Badge> : null}
        </div>
        {velden.datum && <small className="opacity-75">{datum(spot.datum)}</small>}
        <Card.Title as="h2" className="spotkaart-titel mb-1" title={spot.titel}>{spot.titel}</Card.Title>
        <div className="d-flex align-items-center gap-1 flex-wrap spotkaart-knoppen">
          <span className="text-truncate me-auto small">{velden.afzender && <><Icoon naam="user" /> {spot.poster}</>}</span>
          {velden.afzender && spot.spotterId && <Button size="sm" className="kaart-rond" variant={favorieteSpotter ? 'warning' : 'light'} aria-pressed={favorieteSpotter} title={favorieteSpotter ? vertaalTaal('auto.spotter_niet_meer_volgen_0fb8b336') : vertaalTaal('auto.spotter_als_favoriet_markeren_75bb23e5')} aria-label={vertaalTaal('auto.waarde1_poster_a0c4f971', { waarde1: favorieteSpotter ? vertaalTaal('auto.spotter_niet_meer_volgen_0fb8b336') : vertaalTaal('auto.spotter_als_favoriet_markeren_75bb23e5'), poster: spot.poster })} onClick={() => { if (spot.spotterId) wisselSpotter(spot.spotterId) }}>★</Button>}
          {velden.ster && <Button size="sm" className="kaart-rond" variant={bewaard ? "warning" : "light"} aria-pressed={bewaard} title={bewaard ? vertaalTaal('auto.geen_favoriet_meer_32d6ef91') : vertaalTaal('auto.favoriet_6945982b')} onClick={() => wisselBewaard(spot.messageId)}><Icoon naam="star" /></Button>}
          {velden.ddl && <SpotDownloadKnoppen kaart spot={spot} info={info} video={false} meld={(tekst) => waarschuw(spot.titel, tekst)} />}
          {sab && velden.sab && <Button size="sm" className="kaart-pil" variant="success" disabled={bezig} title={vertaalTaal('auto.naar_sabnzbd_3026856f')} onClick={() => void doe('sab')}>{vertaalTaal('auto.sab_26f6c001')}</Button>}
          <PluginActieKnoppen messageId={spot.messageId} categorie={spot.categorie} className="kaart-pil" variant="success" verborgen={verborgenKnoppen} />
          {velden.nzb && <Button size="sm" className="kaart-pil" variant="primary" disabled={bezig} title={vertaalTaal('auto.nzb_bestand_downloaden_94c9c7c2')} onClick={() => void doe('nzb')}><Icoon naam="download" /> {vertaalTaal('auto.nzb_67be7e69')}</Button>}
        </div>
        {melding && <small role="status">{melding}</small>}
      </Card.ImgOverlay>
    </Card>
  )
}

export default SpotKaart
