import { type FormEvent, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Form, InputGroup, Table } from 'react-bootstrap'
import ComponentCard from '@/components/ComponentCard'
import PageMeta from '@/components/PageMeta'
import { haal } from '@/api/client'
import { useAanmelding } from '@/onderdelen/aanmelding'
import { resterend, type Sleutel } from './dagen'

type Nieuw = { id: string; naam: string; sleutel: string }
const json = { 'Content-Type': 'application/json', Accept: 'application/json' }

// Sleutels waarmee plugins en eigen programma's de server bevragen, in plaats van naam en wachtwoord.
export default function ApiSleutels() {
  const aanmelding = useAanmelding().data
  const [naam, setNaam] = useState('')
  const [dagen, setDagen] = useState('90')
  const klant = useQueryClient()
  const ververs = () => klant.invalidateQueries({ queryKey: ['api-sleutels'] })
  const lijst = useQuery({ queryKey: ['api-sleutels'], queryFn: () => haal<Sleutel[]>('/api/sleutels'), enabled: Boolean(aanmelding?.accountsAan), retry: false })
  const maak = useMutation({
    mutationFn: () => haal<Nieuw>('/api/sleutels', { method: 'POST', headers: json, body: JSON.stringify({ naam, dagen: Number(dagen) }) }),
    onSuccess: () => { setNaam(''); vernieuw.reset(); void ververs() },
  })
  const vernieuw = useMutation({
    mutationFn: (id: string) => haal<Nieuw>(`/api/sleutels/${id}/vernieuw`, { method: 'POST', headers: json }),
    onSuccess: () => { maak.reset(); void ververs() },
  })
  const trekIn = useMutation({ mutationFn: (id: string) => haal<void>(`/api/sleutels/${id}`, { method: 'DELETE' }), onSuccess: ververs })
  const nieuw = vernieuw.data ?? maak.data
  const fout = maak.error ?? vernieuw.error ?? trekIn.error ?? lijst.error

  return (
    <div className="content-wrapper">
      <PageMeta title="API-sleutels" />
      <ComponentCard title={<h2>API-sleutels</h2>} toolbox zonderSluiten>
        <div className="panel-content">
          {aanmelding && !aanmelding.accountsAan ? <Alert variant="info" className="mb-0">Accounts staan uit, dus sleutels zijn niet nodig.</Alert> : <>
            <p className="text-muted">Vul een sleutel in bij de plugin in Jellyfin of Emby, in plaats van je naam en wachtwoord.</p>
            <Form onSubmit={(e: FormEvent) => { e.preventDefault(); maak.mutate() }}>
              <InputGroup className="mb-3">
                <Form.Control aria-label="Naam van de sleutel" placeholder="Waarvoor? Bijvoorbeeld Jellyfin woonkamer" maxLength={80} value={naam} onChange={(e) => setNaam(e.target.value)} />
                <Form.Select aria-label="Geldig" style={{ maxWidth: '12rem' }} value={dagen} onChange={(e) => setDagen(e.target.value)}>
                  <option value="30">30 dagen</option>
                  <option value="90">90 dagen</option>
                  <option value="365">1 jaar</option>
                  <option value="0">Onbeperkt</option>
                </Form.Select>
                <Button type="submit" disabled={maak.isPending}>Sleutel maken</Button>
              </InputGroup>
            </Form>
            {fout && <Alert variant="danger">{fout.message}</Alert>}
            {nieuw && <Alert variant="success">
              <div>Kopieer de sleutel van "{nieuw.naam}" nu: hij is hierna niet meer te zien.</div>
              <Form.Control readOnly aria-label="Nieuwe sleutel" className="mt-2" value={nieuw.sleutel ?? ''} onFocus={(e) => e.target.select()} />
            </Alert>}
            {lijst.data && (!lijst.data.length ? <p className="mb-0">Je hebt nog geen sleutels.</p> : <Table responsive hover className="align-middle mb-0">
              <thead><tr><th>Naam</th><th>Sleutel</th><th>Dagen over</th><th><span className="visually-hidden">Acties</span></th></tr></thead>
              <tbody>{lijst.data.map((s) => <tr key={s.id}>
                <td>{s.naam}<div className="small text-muted">sinds {new Date(s.aangemaakt).toLocaleDateString('nl-NL')}</div></td>
                <td><code>{s.einde ? `••••${s.einde}` : '••••'}</code></td>
                <td>{resterend(s) === 'Verlopen' ? <Badge bg="danger">Verlopen</Badge> : resterend(s)}</td>
                <td className="text-end text-nowrap">
                  <Button size="sm" variant="outline-primary" className="me-2" disabled={vernieuw.isPending}
                    onClick={() => { if (window.confirm(`"${s.naam}" vernieuwen? De oude sleutel werkt dan meteen niet meer.`)) vernieuw.mutate(s.id) }}>Vernieuwen</Button>
                  <Button size="sm" variant="outline-danger" disabled={trekIn.isPending}
                    onClick={() => { if (window.confirm(`"${s.naam}" intrekken?`)) trekIn.mutate(s.id) }}>Intrekken</Button>
                </td>
              </tr>)}</tbody>
            </Table>)}
          </>}
        </div>
      </ComponentCard>
    </div>
  )
}
