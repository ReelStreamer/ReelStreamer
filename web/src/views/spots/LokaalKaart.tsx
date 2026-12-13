// Een lokaal bestand als kaart of lijstregel, met afspelen in een venster.
import { useState, type CSSProperties } from 'react'
import { Badge, Button, Card, Modal } from 'react-bootstrap'
import { datum, grootte } from './soort'
import { lokaalUrl, lokaleTitel, type Lokaal } from './lokaal'

const soortSpeler = (pad: string) => (/\.(mp4|m4v|mkv|webm|avi|mov|wmv|mpg|ts)$/i.test(pad) ? 'video' : /\.(mp3|flac|m4a|aac|ogg|opus|wav)$/i.test(pad) ? 'audio' : null)

function Afspelen({ bestand, sluit }: { bestand: Lokaal; sluit: () => void }) {
  const [omzetten, setOmzetten] = useState(false)
  const speler = soortSpeler(bestand.pad)
  return (
    <Modal show onHide={sluit} size="xl" centered>
      <Modal.Header closeButton><Modal.Title className="h6 text-break">{lokaleTitel(bestand)}</Modal.Title></Modal.Header>
      <Modal.Body>
        {speler === 'video' && <video key={String(omzetten)} className="w-100" controls autoPlay src={lokaalUrl(bestand, omzetten ? 'omzetten' : 'bestand')} onError={() => setOmzetten(true)} />}
        {speler === 'audio' && <audio className="w-100" controls autoPlay src={lokaalUrl(bestand)} />}
        <a className="btn btn-outline-secondary btn-sm mt-2" href={lokaalUrl(bestand)} download>Bestand downloaden</a>
      </Modal.Body>
    </Modal>
  )
}

function Knop({ bestand, klasse }: { bestand: Lokaal; klasse: string }) {
  const [open, setOpen] = useState(false)
  if (!soortSpeler(bestand.pad))
    return <a className={`btn btn-sm btn-primary ${klasse}`} href={lokaalUrl(bestand)} download>Openen</a>
  return (
    <>
      <Button size="sm" className={klasse} variant="success" onClick={() => setOpen(true)}>▶ Speel</Button>
      {open && <Afspelen bestand={bestand} sluit={() => setOpen(false)} />}
    </>
  )
}

export const LokaalKaart = ({ bestand }: { bestand: Lokaal }) => (
  <Card className="spotkaart text-white" style={{ '--v': 0.7, '--kleur': '#20c997' } as CSSProperties}>
    <div className="spotkaart-leeg" aria-hidden="true" />
    <Card.ImgOverlay className="d-flex flex-column p-2">
      <div className="d-flex gap-1">
        <Badge bg="success">Op de server</Badge>
        <Badge bg="dark" className="ms-auto">{grootte(bestand.grootte)}</Badge>
      </div>
      <small className="opacity-75 mt-auto">{datum(bestand.gewijzigd)}</small>
      <Card.Title as="h2" className="spotkaart-titel mb-1" title={bestand.pad}>{lokaleTitel(bestand)}</Card.Title>
      <div className="d-flex align-items-center gap-1 spotkaart-knoppen">
        <span className="me-auto small">{bestand.soort}</span>
        <Knop bestand={bestand} klasse="kaart-pil" />
      </div>
    </Card.ImgOverlay>
  </Card>
)

export const LokaalRij = ({ bestand, kolommen }: { bestand: Lokaal; kolommen: string[] }) => (
  <tr>
    <td className="spotlijst-beeld" />
    <td className="text-break">
      <span className="fw-bold">{lokaleTitel(bestand)}</span>
      <div className="small text-muted"><Badge bg="success">Op de server</Badge> {bestand.soort}</div>
    </td>
    {kolommen.map((k) => <td key={k} className="text-nowrap">{k === 'grootte' ? grootte(bestand.grootte) : k === 'datum' ? datum(bestand.gewijzigd) : ''}</td>)}
    <td className="text-end"><Knop bestand={bestand} klasse="" /></td>
  </tr>
)
