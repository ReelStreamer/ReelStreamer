import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { Button, ListGroup, Modal } from 'react-bootstrap'
import { haal } from '@/api/client'

type ServerMappen = { huidig: string | null; boven: string | null; mappen: string[] }

export default function ServerMapKiezer({ id, value, onChange }: { id: string; value: string; onChange: (path: string) => void }) {
  const [open, zetOpen] = useState(false)
  const [data, zetData] = useState<ServerMappen | null>(null)
  const [bezig, zetBezig] = useState(false)
  const [fout, zetFout] = useState('')
  const laad = async (path?: string) => {
    zetBezig(true)
    zetFout('')
    try {
      const query = path ? `?pad=${encodeURIComponent(path)}` : ''
      zetData(await haal<ServerMappen>(`/api/instellingen/mappen${query}`))
    } catch (error) { zetFout(error instanceof Error ? error.message : 'Servermappen laden is mislukt.') }
    finally { zetBezig(false) }
  }
  const toon = () => { zetOpen(true); void laad(value.trim() || undefined) }
  return <>
    <div className="input-group"><input id={id} className="form-control" value={value} onChange={event => onChange(event.target.value)} /><Button type="button" variant="outline-secondary" onClick={toon}>{vertaalTaal('auto.bladeren_320de738')}</Button></div>
    <Modal show={open} onHide={() => zetOpen(false)} centered aria-labelledby={`${id}-titel`}>
      <Modal.Header closeButton><Modal.Title id={`${id}-titel`}>{vertaalTaal('auto.map_op_de_server_kiezen_3e2bded2')}</Modal.Title></Modal.Header>
      <Modal.Body>
        <p className="small text-muted">{vertaalTaal('auto.je_kiest_een_map_op_de_computer_waar_reelstreamer_dr_23947346')}</p>
        {data?.huidig && <div className="d-flex gap-2 align-items-center mb-2"><Button size="sm" variant="outline-secondary" disabled={!data.boven || bezig} onClick={() => void laad(data.boven ?? undefined)}>{vertaalTaal('auto.omhoog_2ef02292')}</Button><code className="text-break">{data.huidig}</code></div>}
        {fout && <p role="alert">{fout}</p>}
        {bezig && <p role="status">{vertaalTaal('auto.mappen_laden_2553cab4')}</p>}
        {!bezig && data && <ListGroup className="mb-3">{data.mappen.map(path => <ListGroup.Item key={path} className="d-flex justify-content-between align-items-center gap-2"><span className="text-break">{path.split(/[\\/]/).filter(Boolean).at(-1) || path}</span><Button size="sm" variant="outline-primary" onClick={() => void laad(path)}>{vertaalTaal('auto.openen_1903f3be')}</Button></ListGroup.Item>)}{data.mappen.length === 0 && data.huidig && <p className="text-muted mb-0">{vertaalTaal('auto.deze_map_bevat_geen_submappen_93a0832f')}</p>}</ListGroup>}
        <Button type="button" disabled={!data?.huidig || bezig} onClick={() => { if (data?.huidig) onChange(data.huidig); zetOpen(false) }}>{vertaalTaal('auto.deze_map_gebruiken_d03db855')}</Button>
      </Modal.Body>
    </Modal>
  </>
}
