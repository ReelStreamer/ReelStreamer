// Een lokaal bestand als kaart of lijstregel, met afspelen in een venster.
import { vertaalTaal } from '@/taal'
import { useState, type CSSProperties } from 'react'
import { Badge, Button, Card, Modal } from 'react-bootstrap'
import { datum, grootte } from './soort'
import { lokaalUrl, lokaleTitel, type Lokaal } from './lokaal'

const soortSpeler = (pad: string) => (/\.(mp4|m4v|mkv|webm|avi|mov|wmv|mpg|ts)$/i.test(pad) ? 'video' : /\.(mp3|flac|m4a|aac|ogg|opus|wav)$/i.test(pad) ? 'audio' : null)

function Poster({ bestand, kaart = false }: { bestand: Lokaal; kaart?: boolean }) {
  const [mislukt, setMislukt] = useState(false)
  if (mislukt || !['Films', 'Series'].includes(bestand.soort))
    return kaart ? <div className="spotkaart-leeg" aria-hidden="true" /> : null
  return <img className={kaart ? "card-img" : "rounded"} width={kaart ? undefined : 160} alt="" loading="lazy"
    src={lokaalUrl(bestand, 'poster')} onError={() => setMislukt(true)} />
}

function BestandVenster({ bestand, automatisch, sluit }: { bestand: Lokaal; automatisch: boolean; sluit: () => void }) {
  const [omzetten, setOmzetten] = useState(false)
  const speler = soortSpeler(bestand.pad)
  return (
    <Modal show onHide={sluit} size="xl" centered scrollable aria-labelledby="lokaal-bestand-titel">
      <Modal.Header closeButton closeLabel="Sluiten">
        <Modal.Title id="lokaal-bestand-titel" className="h5 text-break">{lokaleTitel(bestand)}</Modal.Title>
      </Modal.Header>
      <Modal.Body>
        <div className="d-flex flex-wrap gap-3 align-items-start">
          <Poster bestand={bestand} />
          <div className="flex-grow-1" style={{ flexBasis: '20rem' }}>
            <p>{bestand.soort} · {grootte(bestand.grootte)} · {datum(bestand.gewijzigd)}</p>
            {speler === 'video' && <video key={String(omzetten)} className="w-100" controls autoPlay={automatisch} preload="metadata"
              src={lokaalUrl(bestand, omzetten ? "omzetten" : "bestand")} onError={() => setOmzetten(true)} />}
            {speler === 'audio' && <audio className="w-100" controls autoPlay={automatisch} preload="metadata" src={lokaalUrl(bestand)} />}
            <a className="btn btn-outline-secondary btn-sm mt-2" href={lokaalUrl(bestand)} download>{vertaalTaal('auto.bestand_downloaden_bdcbe103')}</a>
          </div>
        </div>
      </Modal.Body>
    </Modal>
  )
}

function Knop({ bestand, klasse, speel }: { bestand: Lokaal; klasse: string; speel: () => void }) {
  if (!soortSpeler(bestand.pad))
    return <a className={`btn btn-sm btn-primary ${klasse}`} href={lokaalUrl(bestand)} download>{vertaalTaal('auto.openen_1903f3be')}</a>
  return <Button size="sm" className={klasse} variant="success" onClick={speel}>{vertaalTaal('auto.speel_eb1025ce')}</Button>
}

export function LokaalKaart({ bestand }: { bestand: Lokaal }) {
  const [open, zetOpen] = useState<'bekijken' | 'afspelen' | null>(null)
  return <>
    <Card className="spotkaart text-white" style={{ '--v': 0.7, '--kleur': '#20c997' } as CSSProperties}>
      <Poster bestand={bestand} kaart />
      <Card.ImgOverlay className="d-flex flex-column p-2">
        <div className="d-flex gap-1">
          <Badge bg="success">{vertaalTaal('auto.op_de_server_8b7785e0')}</Badge>
          <Badge bg="dark" className="ms-auto">{grootte(bestand.grootte)}</Badge>
        </div>
        <small className="opacity-75 mt-auto">{datum(bestand.gewijzigd)}</small>
        <button type="button" className="stretched-link border-0 p-0 bg-transparent"
          aria-label={vertaalTaal('auto.bekijk_waarde1_606a69f0', { waarde1: lokaleTitel(bestand) })} onClick={() => zetOpen('bekijken')} />
        <Card.Title as="h2" className="spotkaart-titel mb-1" title={bestand.pad}>{lokaleTitel(bestand)}</Card.Title>
        <div className="d-flex align-items-center gap-1 spotkaart-knoppen">
          <span className="me-auto small">{bestand.soort}</span>
          <Knop bestand={bestand} klasse="kaart-pil" speel={() => zetOpen('afspelen')} />
        </div>
      </Card.ImgOverlay>
    </Card>
    {open && <BestandVenster bestand={bestand} automatisch={open === 'afspelen'} sluit={() => zetOpen(null)} />}
  </>
}

export function LokaalRij({ bestand, kolommen }: { bestand: Lokaal; kolommen: string[] }) {
  const [open, zetOpen] = useState<'bekijken' | 'afspelen' | null>(null)
  return <>
    <tr>
      <td className="spotlijst-beeld"><Poster bestand={bestand} /></td>
      <td className="text-break">
        <button type="button" className="btn btn-link fw-bold p-0 text-start" onClick={() => zetOpen('bekijken')}>{lokaleTitel(bestand)}</button>
        <div className="small text-muted"><Badge bg="success">{vertaalTaal('auto.op_de_server_8b7785e0')}</Badge> {bestand.soort}</div>
      </td>
      {kolommen.map((k) => <td key={k} className="text-nowrap">{k === 'grootte' ? grootte(bestand.grootte) : k === 'datum' ? datum(bestand.gewijzigd) : ''}</td>)}
      <td className="text-end"><Knop bestand={bestand} klasse="" speel={() => zetOpen('afspelen')} /></td>
    </tr>
    {open && <BestandVenster bestand={bestand} automatisch={open === 'afspelen'} sluit={() => zetOpen(null)} />}
  </>
}
