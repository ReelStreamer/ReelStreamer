import { vertaalTaal } from '@/taal'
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
    <Modal.Header closeButton><Modal.Title>{vertaalTaal('auto.plugin_verwijderen_892d8a0d')}</Modal.Title></Modal.Header>
    <Modal.Body>
      <p>{vertaalTaal('auto.weet_je_zeker_dat_je_65000fb2')} {plugin.naam} {vertaalTaal('auto.wilt_verwijderen_6d86f03f')}</p>
      <Form.Check type="checkbox" id="plugin-gegevens-wissen" label={vertaalTaal('auto.ook_instellingen_en_gegevens_wissen_25fcc932')} checked={gegevens} onChange={e => zetGegevens(e.target.checked)} />
      {fout && <Alert variant="danger" className="mt-3 mb-0">{fout}</Alert>}
    </Modal.Body>
    <Modal.Footer>
      <Button variant="secondary" onClick={annuleren} disabled={bezig}>{vertaalTaal('auto.annuleren_35de0a19')}</Button>
      <Button variant="danger" onClick={() => bevestigen(gegevens)} disabled={bezig}>{bezig ? vertaalTaal('auto.verwijderen_3a962f26') : vertaalTaal('auto.plugin_verwijderen_892d8a0d')}</Button>
    </Modal.Footer>
  </Modal>
}
