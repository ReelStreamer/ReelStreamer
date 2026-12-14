import { useEffect, useState } from 'react'
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { TalenKeuze } from '@/onderdelen/TalenKeuze'
import ComponentCard from '@/components/ComponentCard'
import { haal } from '@/api/client'
import type { PluginGebruikersVoorkeuren } from '@/api/typen'
import { useAanmelding } from '@/onderdelen/aanmelding'

type Waarden = Record<string, unknown>

const Voorkeuren = () => {
  const aanmelding = useAanmelding().data
  const cache = useQueryClient()
  const query = useQuery({
    queryKey: ['mijn-pluginvoorkeuren'],
    queryFn: () => haal<PluginGebruikersVoorkeuren[]>('/api/ik/plugins'),
    enabled: aanmelding?.accountsAan === true && aanmelding.aangemeld,
    retry: false,
  })
  const [concept, setConcept] = useState<Record<string, Waarden>>({})
  const [melding, setMelding] = useState('')
  const [opgeslagen, setOpgeslagen] = useState('')

  useEffect(() => {
    if (query.data) setConcept(Object.fromEntries(query.data.map((p) => [p.id, p.waarden])))
  }, [query.data])

  if (aanmelding?.accountsAan === false) return <Alert variant="info" className="mb-0">Persoonlijke pluginvoorkeuren zijn beschikbaar wanneer gebruikersaccounts zijn ingeschakeld.</Alert>

  const wijzig = (id: string, sleutel: string, waarde: unknown) => setConcept((huidig) => ({
    ...huidig,
    [id]: { ...(huidig[id] ?? {}), [sleutel]: waarde },
  }))

  const bewaar = async (plugin: PluginGebruikersVoorkeuren) => {
    setMelding('')
    setOpgeslagen('')
    try {
      await haal<void>(`/api/ik/plugins/${encodeURIComponent(plugin.id)}/voorkeuren`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ waarden: concept[plugin.id] ?? {} }),
      })
      await cache.invalidateQueries({ queryKey: ['mijn-pluginvoorkeuren'] })
      await cache.invalidateQueries({ queryKey: ['mijn-pluginvoorkeur'] })
      await cache.invalidateQueries({ queryKey: ['plugin-acties'] })
      setOpgeslagen(plugin.id)
    } catch (e) {
      setMelding((e as Error).message)
    }
  }

  return (
    <>
      {melding && <Alert variant="danger">{melding}</Alert>}
      {query.isPending && <Spinner animation="border" role="status" />}
      {query.isError && <Alert variant="danger">Pluginvoorkeuren konden niet worden geladen.</Alert>}
      {query.data?.length === 0 && <Card body>Er zijn nog geen persoonlijke plugininstellingen beschikbaar.</Card>}
      {(query.data ?? []).map((plugin) => (
        <ComponentCard key={plugin.id} title={<h2>{plugin.naam}</h2>} toolbox zonderSluiten>
          <div className="panel-content">
            {plugin.instellingen.map((instelling) => {
              const waarde = concept[plugin.id]?.[instelling.sleutel] ?? instelling.standaard ?? ''
              if (instelling.sleutel === 'talen') return <Form.Group key={instelling.sleutel} className="mb-3"><Form.Label htmlFor={`${plugin.id}-talen`}>{instelling.label}</Form.Label><TalenKeuze id={`${plugin.id}-talen`} waarde={String(waarde)} wijzig={(talen) => wijzig(plugin.id, instelling.sleutel, talen)} /></Form.Group>
              if (instelling.soort === 'aan') return <Form.Check key={instelling.sleutel} type="switch" className="mb-3" label={instelling.label} checked={Boolean(waarde)} onChange={(e) => wijzig(plugin.id, instelling.sleutel, e.target.checked)} />
              if (instelling.soort === 'keuze') return <Form.Group key={instelling.sleutel} className="mb-3"><Form.Label>{instelling.label}</Form.Label><Form.Select value={String(waarde)} onChange={(e) => wijzig(plugin.id, instelling.sleutel, e.target.value)}>{(instelling.keuzes ?? []).map((keuze) => <option key={keuze}>{keuze}</option>)}</Form.Select></Form.Group>
              if (instelling.soort === 'getal') return <Form.Group key={instelling.sleutel} className="mb-3"><Form.Label>{instelling.label}</Form.Label><Form.Control type="number" min={instelling.min ?? undefined} max={instelling.max ?? undefined} value={String(waarde)} onChange={(e) => wijzig(plugin.id, instelling.sleutel, e.target.value === '' ? null : Number(e.target.value))} /></Form.Group>
              return <Form.Group key={instelling.sleutel} className="mb-3"><Form.Label>{instelling.label}</Form.Label><Form.Control value={String(waarde)} onChange={(e) => wijzig(plugin.id, instelling.sleutel, e.target.value)} /></Form.Group>
            })}
            {plugin.instellingen.some((i) => i.uitleg) && <div className="small text-muted mb-3">{plugin.instellingen.filter((i) => i.uitleg).map((i) => i.uitleg).join(' ')}</div>}
            <Button onClick={() => void bewaar(plugin)}>{opgeslagen === plugin.id ? 'Opgeslagen' : 'Opslaan'}</Button>
          </div>
        </ComponentCard>
      ))}
    </>
  )
}

export default Voorkeuren
