// Een map toevoegen of bewerken.
import { vertaalTaal } from '@/taal'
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
      <Modal.Header closeButton><Modal.Title>{begin.map ? vertaalTaal('auto.map_bewerken_b0b5acb2') : vertaalTaal('auto.map_toevoegen_4100b2e1')}</Modal.Title></Modal.Header>
      <Modal.Body className="d-grid gap-3">
        <label>{vertaalTaal('auto.soort_05a1848e')}
          <Form.Select value={r.soort} onChange={e => zet({ ...r, soort: e.target.value })}>
            {vrij.map(([s, label]) => <option key={s} value={s}>{label}</option>)}
            <option value="eigen">{vertaalTaal('auto.anders_89141b00')}</option>
          </Form.Select>
        </label>
        {r.soort === 'eigen' && <label>{vertaalTaal('auto.naam_17c26a8a')}<Form.Control placeholder={vertaalTaal('auto.audio_dts_bab31718')} required value={r.naam} onChange={e => zet({ ...r, naam: e.target.value.replace(/[;=]/g, '') })} /></label>}
        <div>
          <Form.Label htmlFor="map-pad">{vertaalTaal('auto.map_44a7f051')}</Form.Label>
          <InputGroup>
            <Form.Control id="map-pad" placeholder={vertaalTaal('auto.mnt_media_movies_c6a62934')} required pattern="(/|[A-Za-z]:|\\\\).*" value={r.map} onChange={e => zet({ ...r, map: e.target.value.replace(/;/g, '') })} />
            <Button variant="outline-primary" onClick={() => zetBladeren(!bladeren)}>{vertaalTaal('auto.bladeren_7df5fece')}</Button>
          </InputGroup>
        </div>
        {bladeren && <MapKiezer begin={r.map} kies={map => { zet({ ...r, map }); zetBladeren(false) }} />}
        <Form.Check type="switch" id="map-streamen" label={vertaalTaal('auto.mag_gestreamd_worden_f32f6fe3')} checked={r.streamen} onChange={e => zet({ ...r, streamen: e.target.checked })} />
        <p className="small text-muted mb-0">{vertaalTaal('auto.draait_reelstreamer_als_beveiligde_linux_dienst_dan__4cbe02d6')}</p>
        {dubbel && <Alert variant="warning" className="mb-0">{vertaalTaal('auto.de_naam_8699d2db')}{dubbel}{vertaalTaal('auto.is_al_in_gebruik_fc0b933a')}</Alert>}
        {fout && <Alert variant="danger" className="mb-0">{fout}</Alert>}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="outline-secondary" onClick={sluit}>{vertaalTaal('auto.annuleren_35de0a19')}</Button>
        <Button type="submit" disabled={bezig}>{bezig ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</Button>
      </Modal.Footer>
    </Form>
  </Modal>
}
