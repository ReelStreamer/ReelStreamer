import { useState } from 'react'
import { type PluginManifest } from '../../../api/typen'
import { Alert, Button, Form, Modal } from 'react-bootstrap'

export function PluginVerwijderDialoog({ plugin, bezig, fout, annuleren, bevestigen }: {
  plugin: PluginManifest
  bezig: boolean
  fout?: string
  annuleren: () => void
  bevestigen: (gegevens: boolean) => void
}) {
  const [gegevens, zetGegevens] = useState(false)
  return <Modal show onHide={annuleren} centered>
    <Modal.Header closeButton><Modal.Title>Plugin verwijderen</Modal.Title></Modal.Header>
    <Modal.Body>
      <p>Weet je zeker dat je {plugin.naam} wilt verwijderen?</p>
      <Form.Check type="checkbox" id="plugin-gegevens-wissen" label="Ook instellingen en gegevens wissen" checked={gegevens} onChange={e => zetGegevens(e.target.checked)} />
      {fout && <Alert variant="danger" className="mt-3 mb-0">{fout}</Alert>}
    </Modal.Body>
    <Modal.Footer>
      <Button variant="secondary" onClick={annuleren} disabled={bezig}>Annuleren</Button>
      <Button variant="danger" onClick={() => bevestigen(gegevens)} disabled={bezig}>{bezig ? 'Verwijderen…' : 'Plugin verwijderen'}</Button>
    </Modal.Footer>
  </Modal>
}
