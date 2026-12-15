import { vertaalTaal } from '@/taal'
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
  const [indexNaam, setIndexNaam] = useState('reelstreamer')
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
  if (q.isPending) return <p role="status">{vertaalTaal('auto.quicksearch_instellingen_laden_b0347153')}</p>
  if (q.isError && !q.data) return <Alert variant="danger">{vertaalTaal('auto.quicksearch_instellingen_konden_niet_worden_geladen_254374c5')}</Alert>
  return <form onSubmit={verzend} className="d-grid gap-3" style={{ maxWidth: '42rem' }}>
    <p>{vertaalTaal('auto.quicksearch_is_optioneel_nieuwe_spots_worden_in_batc_bf9781a5')} <code>{vertaalTaal('auto.meili_url_fbc0cda3')}</code> {vertaalTaal('auto.en_411a658a')} <code>{vertaalTaal('auto.meili_master_key_1497bfbc')}</code> {vertaalTaal('auto.overschrijven_de_url_en_sleutel_een_ingestelde_6e445acf')} <code>{vertaalTaal('auto.meili_url_fbc0cda3')}</code> {vertaalTaal('auto.schakelt_quicksearch_in_1ebaea1c')}</p>
    <MeilisearchAantallen />
    <details>
      <summary>{vertaalTaal('auto.quicksearch_installeren_en_verbinden_218b309f')}</summary>
      <div className="d-grid gap-2 mt-2">
        <p>{vertaalTaal('auto.quicksearch_is_een_aparte_server_de_software_heet_me_bcdf3d5d')} <code>{vertaalTaal('auto.reelstreamer_e03dc27a')}</code>{vertaalTaal('auto.jellyfin_gebruikt_zijn_eigen_index_op_dezelfde_serve_5b1157c0')}</p>
        <h6>{vertaalTaal('auto.proxmox_community_scripts_3b6a61d3')}</h6>
        <p>{vertaalTaal('auto.voer_dit_uit_in_de_shell_van_een_proxmox_node_het_sc_b3f217a9')}</p>
        <pre className="text-break"><code>{vertaalTaal('auto.bash_c_curl_fssl_https_raw_githubusercontent_com_com_d1e56ba6')}</code></pre>
        <p>{vertaalTaal('auto.na_installatie_gebruik_je_het_ip_adres_van_de_lxc_me_55fcefff')}</p>
        <h6>{vertaalTaal('auto.linux_docker_d4e55a17')}</h6>
        <pre className="text-break"><code>{`docker run -d --name meilisearch --restart unless-stopped -p 7700:7700 -e MEILI_MASTER_KEY="VUL_EEN_LANGE_UNIEKE_SLEUTEL_IN" -v meilisearch_data:/meili_data getmeili/meilisearch:latest`}</code></pre>
        <p>{vertaalTaal('auto.beperk_met_de_firewall_welke_computers_poort_7700_mo_1dd304d7')} <code>{vertaalTaal('auto.http_127_0_0_1_7700_39899398')}</code>{vertaalTaal('auto.op_een_andere_computer_het_ip_adres_van_de_server_en_27fb86b8')}</p>
        <h6>{vertaalTaal('auto.windows_msi_aae42b68')}</h6>
        <p>{vertaalTaal('auto.de_msi_start_standaard_een_lokale_quicksearch_op_de__70ecffab')} <code>{vertaalTaal('auto.http_127_0_0_1_7700_39899398')}</code>{vertaalTaal('auto.docker_en_proxmox_zijn_hiervoor_niet_nodig_wil_je_ee_8f905ff4')}</p>
      </div>
    </details>
    <label className="form-check"><input className="form-check-input" type="checkbox" checked={aan} onChange={e => setAan(e.target.checked)} /> <span className="form-check-label">{vertaalTaal('auto.quicksearch_gebruiken_8de14d08')}</span></label>
    <label>{vertaalTaal('auto.server_url_8f0e2046')}<input className="form-control" type="url" placeholder={vertaalTaal('auto.http_meilisearch_7700_5a0d0d59')} value={url} onChange={e => setUrl(e.target.value)} /></label>
    <label>{vertaalTaal('auto.indexnaam_2b7e9d04')}<input className="form-control" value={indexNaam} onChange={e => setIndexNaam(e.target.value)} /></label>
    <label>{vertaalTaal('auto.api_sleutel_fa8dd0ac')}<input className="form-control" type="password" autoComplete="new-password" placeholder={q.data?.sleutelIngesteld ? '******' : undefined} value={apiSleutel} onChange={e => setApiSleutel(e.target.value)} /></label>
    {q.data?.sleutelIngesteld && <label className="form-check"><input className="form-check-input" type="checkbox" checked={sleutelWissen} onChange={e => setSleutelWissen(e.target.checked)} /> <span className="form-check-label">{vertaalTaal('auto.opgeslagen_api_sleutel_wissen_79480ace')}</span></label>}
    {melding && <Alert variant={opslaan.isError ? "danger" : "info"} role="status">{melding}</Alert>}
    <div><button className="btn btn-primary" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_en_indexeren_e0d099a6')}</button></div>
  </form>
}
