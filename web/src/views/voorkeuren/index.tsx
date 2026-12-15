import { vertaalTaal } from '@/taal'
import { useEffect, useState } from 'react'
import { Alert, Button, Card, Form, Spinner } from 'react-bootstrap'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { TalenKeuze } from '@/onderdelen/TalenKeuze'
import ComponentCard from '@/components/ComponentCard'
import { haal } from '@/api/client'
import type { PluginGebruikersVoorkeuren } from '@/api/typen'
import { useAanmelding } from '@/onderdelen/aanmelding'
import { beschikbareTalen, huidigeTaal, taalNaam, wijzigTaal } from '@/taal'

type Waarden = Record<string, unknown>

const TaalKaart = () => beschikbareTalen.length > 1 ? <ComponentCard title={<h2>{vertaalTaal('auto.taal_71cca36b')}</h2>} toolbox zonderSluiten>
  <Form.Group>
    <Form.Label htmlFor="app-taal">{vertaalTaal('auto.taal_van_de_app_9d541eaa')}</Form.Label>
    <Form.Select id="app-taal" value={huidigeTaal()} onChange={(e) => wijzigTaal(e.target.value)}>
      {beschikbareTalen.map((taal) => <option key={taal} value={taal}>{taalNaam(taal)}</option>)}
    </Form.Select>
  </Form.Group>
</ComponentCard> : null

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

  if (aanmelding?.accountsAan === false) return <><TaalKaart /><Alert variant="info" className="mb-0">{vertaalTaal('auto.persoonlijke_pluginvoorkeuren_zijn_beschikbaar_wanne_eff52b61')}</Alert></>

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
      <TaalKaart />
      {melding && <Alert variant="danger">{melding}</Alert>}
      {query.isPending && <Spinner animation="border" role="status" />}
      {query.isError && <Alert variant="danger">{vertaalTaal('auto.pluginvoorkeuren_konden_niet_worden_geladen_941aa8c8')}</Alert>}
      {query.data?.length === 0 && <Card body>{vertaalTaal('auto.er_zijn_nog_geen_persoonlijke_plugininstellingen_bes_ed75f07d')}</Card>}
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
            <Button onClick={() => void bewaar(plugin)}>{opgeslagen === plugin.id ? vertaalTaal('auto.opgeslagen_b79010e2') : vertaalTaal('auto.opslaan_414388eb')}</Button>
          </div>
        </ComponentCard>
      ))}
    </>
  )
}

export default Voorkeuren
