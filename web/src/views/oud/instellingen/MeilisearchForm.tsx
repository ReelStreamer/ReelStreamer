import { useEffect, useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert } from 'react-bootstrap'
import { haal } from '@/api/client'
import MeilisearchAantallen from './MeilisearchAantallen'

type Status = { aan: boolean; url: string; indexNaam: string; sleutelIngesteld: boolean; status: string }

export default function MeilisearchForm() {
  const cache = useQueryClient()
  const q = useQuery({ queryKey: ['instellingen', 'meilisearch'], queryFn: () => haal<Status>('/api/instellingen/meilisearch'), retry: false })
  const [aan, setAan] = useState(false)
  const [url, setUrl] = useState('')
  const [indexNaam, setIndexNaam] = useState('nzbstreamer')
  const [apiSleutel, setApiSleutel] = useState('')
  const [sleutelWissen, setSleutelWissen] = useState(false)
  const [melding, setMelding] = useState('')
  useEffect(() => {
    if (!q.data) return
    setAan(q.data.aan); setUrl(q.data.url); setIndexNaam(q.data.indexNaam)
  }, [q.data])
  const opslaan = useMutation({
    mutationFn: () => haal<Status>('/api/instellingen/meilisearch', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aan, url, indexNaam, apiSleutel: apiSleutel || null, sleutelWissen }) }),
    onSuccess: async status => { setApiSleutel(''); setSleutelWissen(false); cache.setQueryData(['instellingen', 'meilisearch'], status); await cache.invalidateQueries({ queryKey: ['instellingen', 'meilisearch'] }); setMelding(status.status) },
    onError: e => setMelding(e instanceof Error ? e.message : 'Quicksearch-instellingen opslaan is mislukt.'),
  })
  const verzend = (e: FormEvent) => { e.preventDefault(); setMelding(''); opslaan.mutate() }
  if (q.isPending) return <p role="status">Quicksearch-instellingen laden…</p>
  if (q.isError && !q.data) return <Alert variant="danger">Quicksearch-instellingen konden niet worden geladen.</Alert>
  return <form onSubmit={verzend} className="d-grid gap-3" style={{ maxWidth: '42rem' }}>
    <p>Quicksearch is optioneel. Nieuwe spots worden in batches bijgewerkt; een volledige herindexering bouwt een tijdelijke index op en wisselt die daarna in één stap om. De omgevingsvariabelen <code>MEILI_URL</code> en <code>MEILI_MASTER_KEY</code> overschrijven de URL en sleutel; een ingestelde <code>MEILI_URL</code> schakelt Quicksearch in.</p>
    <MeilisearchAantallen />
    <details>
      <summary>Quicksearch installeren en verbinden</summary>
      <div className="d-grid gap-2 mt-2">
        <p>Quicksearch is een aparte server (de software heet Meilisearch). Installeer hem één keer. NZBstreamer maakt standaard de eigen index <code>nzbstreamer</code>; Jellyfin gebruikt zijn eigen index op dezelfde server.</p>
        <h6>Proxmox: Community Scripts</h6>
        <p>Voer dit uit in de shell van een Proxmox-node. Het script maakt een aparte LXC aan:</p>
        <pre className="text-break"><code>{'bash -c "$(curl -fsSL https://raw.githubusercontent.com/community-scripts/ProxmoxVE/main/ct/meilisearch.sh)"'}</code></pre>
        <p>Na installatie gebruik je het IP-adres van de LXC met poort 7700. NZBstreamer moet indexen aanmaken en bijwerken: gebruik de Default Admin API Key of een API-sleutel met de benodigde schrijfrechten; de Default Search API Key is hiervoor te beperkt.</p>
        <h6>Linux: Docker</h6>
        <pre className="text-break"><code>{`docker run -d --name meilisearch --restart unless-stopped -p 7700:7700 -e MEILI_MASTER_KEY="VUL_EEN_LANGE_UNIEKE_SLEUTEL_IN" -v meilisearch_data:/meili_data getmeili/meilisearch:latest`}</code></pre>
        <p>Beperk met de firewall welke computers poort 7700 mogen bereiken. Gebruik voor dezelfde computer <code>http://127.0.0.1:7700</code>; op een andere computer het IP-adres van de server en een API-sleutel met schrijfrechten.</p>
        <h6>Windows-MSI</h6>
        <p>De MSI start standaard een lokale Quicksearch op de achtergrond. Bij de eerste start downloadt NZBstreamer de officiële Windowsbinary (ongeveer 335 MB), controleert de download en stelt de verbinding automatisch in op <code>http://127.0.0.1:7700</code>. Docker en Proxmox zijn hiervoor niet nodig. Wil je een gedeelde Quicksearch gebruiken, vul dan het serveradres en een API-sleutel met schrijfrechten hierboven in.</p>
      </div>
    </details>
    <label className="form-check"><input className="form-check-input" type="checkbox" checked={aan} onChange={e => setAan(e.target.checked)} /> <span className="form-check-label">Quicksearch gebruiken</span></label>
    <label>Server-URL<input className="form-control" type="url" placeholder="http://meilisearch:7700" value={url} onChange={e => setUrl(e.target.value)} /></label>
    <label>Indexnaam<input className="form-control" value={indexNaam} onChange={e => setIndexNaam(e.target.value)} /></label>
    <label>API-sleutel{q.data?.sleutelIngesteld && <span className="small text-muted"> (ingesteld; leeg laten om te behouden)</span>}<input className="form-control" type="password" autoComplete="new-password" value={apiSleutel} onChange={e => setApiSleutel(e.target.value)} /></label>
    {q.data?.sleutelIngesteld && <label className="form-check"><input className="form-check-input" type="checkbox" checked={sleutelWissen} onChange={e => setSleutelWissen(e.target.checked)} /> <span className="form-check-label">Opgeslagen API-sleutel wissen</span></label>}
    {melding && <Alert variant={opslaan.isError ? 'danger' : 'info'} role="status">{melding}</Alert>}
    <div><button className="btn btn-primary" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan en indexeren'}</button></div>
  </form>
}
