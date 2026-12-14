// Een map toevoegen of bewerken.
import { useState, type FormEvent } from 'react'
import { Alert, Button, Form, InputGroup, Modal } from 'react-bootstrap'
import MapKiezer from './MapKiezer'
import { dubbeleNaam, SOORTEN, type Rij } from './mappen'

type Props = { begin: Rij; anderen: Rij[]; bezig: boolean; fout?: string; bewaar: (rij: Rij) => void; sluit: () => void }

export default function MapDialoog({ begin, anderen, bezig, fout, bewaar, sluit }: Props) {
  const [r, zet] = useState(begin)
  const [bladeren, zetBladeren] = useState(false)
  const dubbel = dubbeleNaam([...anderen, r])
  const vrij = SOORTEN.filter(([s]) => !anderen.some(a => a.soort === s))
  const verzend = (e: FormEvent) => { e.preventDefault(); if (!dubbel) bewaar(r) }

  return <Modal show onHide={sluit} size="lg">
    <Form onSubmit={verzend}>
      <Modal.Header closeButton><Modal.Title>{begin.map ? 'Map bewerken' : 'Map toevoegen'}</Modal.Title></Modal.Header>
      <Modal.Body className="d-grid gap-3">
        <label>Soort
          <Form.Select value={r.soort} onChange={e => zet({ ...r, soort: e.target.value })}>
            {vrij.map(([s, label]) => <option key={s} value={s}>{label}</option>)}
            <option value="eigen">Anders…</option>
          </Form.Select>
        </label>
        {r.soort === 'eigen' && <label>Naam<Form.Control placeholder="Audio DTS" required value={r.naam} onChange={e => zet({ ...r, naam: e.target.value.replace(/[;=]/g, '') })} /></label>}
        <div>
          <Form.Label htmlFor="map-pad">Map</Form.Label>
          <InputGroup>
            <Form.Control id="map-pad" placeholder="/mnt/media/movies" required pattern="(/|[A-Za-z]:|\\\\).*" value={r.map} onChange={e => zet({ ...r, map: e.target.value.replace(/;/g, '') })} />
            <Button variant="outline-primary" onClick={() => zetBladeren(!bladeren)}>Bladeren</Button>
          </InputGroup>
        </div>
        {bladeren && <MapKiezer begin={r.map} kies={map => { zet({ ...r, map }); zetBladeren(false) }} />}
        <Form.Check type="switch" id="map-streamen" label="Mag gestreamd worden" checked={r.streamen} onChange={e => zet({ ...r, streamen: e.target.checked })} />
        <p className="small text-muted mb-0">Draait ReelStreamer als beveiligde Linux-dienst, dan moet hij in een nieuwe map ook mogen schrijven (zie de installatiehandleiding).</p>
        {dubbel && <Alert variant="warning" className="mb-0">De naam "{dubbel}" is al in gebruik.</Alert>}
        {fout && <Alert variant="danger" className="mb-0">{fout}</Alert>}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={sluit}>Annuleren</Button>
        <Button type="submit" disabled={bezig}>{bezig ? 'Opslaan…' : 'Opslaan'}</Button>
      </Modal.Footer>
    </Form>
  </Modal>
}
