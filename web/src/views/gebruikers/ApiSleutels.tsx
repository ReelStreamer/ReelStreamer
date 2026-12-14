import { type FormEvent, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Form, InputGroup } from 'react-bootstrap'
import ComponentCard from '@/components/ComponentCard'
import { haal } from '@/api/client'

type Sleutel = { id: string; naam: string; aangemaakt: string }
type Nieuw = { id: string; naam: string; sleutel: string }

const json = { 'Content-Type': 'application/json', Accept: 'application/json' }

// Sleutels waarmee plugins en eigen programma's de server bevragen, in plaats van naam en wachtwoord.
const ApiSleutels = () => {
  const [naam, setNaam] = useState('')
  const klant = useQueryClient()
  const ververs = () => klant.invalidateQueries({ queryKey: ['api-sleutels'] })
  const lijst = useQuery({ queryKey: ['api-sleutels'], queryFn: () => haal<Sleutel[]>('/api/sleutels') })
  const maak = useMutation({
    mutationFn: () => haal<Nieuw>('/api/sleutels', { method: 'POST', headers: json, body: JSON.stringify({ naam }) }),
    onSuccess: () => { setNaam(''); void ververs() },
  })
  const trekIn = useMutation({ mutationFn: (id: string) => fetch(`/api/sleutels/${id}`, { method: 'DELETE' }), onSuccess: ververs })

  return (
    <ComponentCard title={<h2>Mijn API-sleutels</h2>} toolbox zonderSluiten>
      <div className="panel-content">
        <p className="text-muted">Vul zo&apos;n sleutel in bij de plugin in Jellyfin of Emby, in plaats van je naam en wachtwoord.</p>
        <Form onSubmit={(e: FormEvent) => { e.preventDefault(); maak.mutate() }}>
          <InputGroup className="mb-3">
            <Form.Control aria-label="Naam van de sleutel" placeholder="Waarvoor? Bijvoorbeeld Jellyfin woonkamer" maxLength={80} value={naam} onChange={(e) => setNaam(e.target.value)} />
            <Button type="submit" disabled={maak.isPending}>Sleutel maken</Button>
          </InputGroup>
        </Form>
        {maak.isError && <Alert variant="danger">{maak.error.message}</Alert>}
        {maak.data && (
          <Alert variant="success">
            <div>Kopieer de sleutel nu: hij is hierna niet meer te zien.</div>
            <Form.Control readOnly aria-label="Nieuwe sleutel" className="mt-2" value={maak.data.sleutel ?? ''} onFocus={(e) => e.target.select()} />
          </Alert>
        )}
        {lijst.data?.map((s) => (
          <div key={s.id} className="d-flex align-items-center gap-2 py-1">
            <span className="flex-grow-1">{s.naam} <small className="text-muted">sinds {new Date(s.aangemaakt).toLocaleDateString('nl-NL')}</small></span>
            <Button size="sm" variant="outline-danger" disabled={trekIn.isPending} onClick={() => trekIn.mutate(s.id)}>Intrekken</Button>
          </div>
        ))}
      </div>
    </ComponentCard>
  )
}

export default ApiSleutels
