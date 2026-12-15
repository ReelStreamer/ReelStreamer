import { vertaalTaal } from '@/taal'
import { useState, type FormEvent } from 'react'
import { Alert, Button, Card, Form } from 'react-bootstrap'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/api/client'

export default function Steam({ id }: { id: string }) {
  const cache = useQueryClient()
  const instellingen = useQuery({ queryKey: ['steam-sleutel'], queryFn: api.steamSleutel, retry: false })
  const [steamSleutel, zetSteamSleutel] = useState('')
  const bewaarSleutel = useMutation({
    mutationFn: () => api.steamSleutelOpslaan(steamSleutel),
    onSuccess: async () => { zetSteamSleutel(''); await cache.invalidateQueries({ queryKey: ['steam-sleutel'] }) },
  })
  const opslagSleutel=`steam-appid-${id}`
  const opgeslagen=()=>{try{const n=Number(sessionStorage.getItem(opslagSleutel));return Number.isSafeInteger(n)&&n>0?n:undefined}catch{return undefined}}
  const [appId, zetAppId] = useState<number | undefined>(opgeslagen)
  const [veld, zetVeld] = useState(()=>appId?.toString()??'')
  const spel = useQuery({ queryKey: ['steam-spel', id, appId], queryFn: () => api.steamInfo(id, appId), enabled: instellingen.data?.ingesteld === true, retry: false, staleTime: 60 * 60_000 })
  if (instellingen.isPending || instellingen.isError || !instellingen.data) return null
  const zoek = (e: FormEvent) => {
    e.preventDefault()
    const n = veld.trim() ? Number(veld) : undefined
    if (n !== undefined && (!Number.isSafeInteger(n) || n <= 0)) return
    zetAppId(n)
    try { if(n)sessionStorage.setItem(opslagSleutel,String(n));else sessionStorage.removeItem(opslagSleutel) } catch {}
  }
  return <Card className="mt-3 shadow-sm"><Card.Body>
    <h2 className="h5">{vertaalTaal('auto.steam_b6407b93')}</h2>
    {!instellingen.data.ingesteld && <>
      <p>{vertaalTaal('auto.vul_je_eigen_steam_web_api_sleutel_in_om_spelscores__ca2cf882')}</p>
      <Form className="d-flex gap-2" onSubmit={e => { e.preventDefault(); bewaarSleutel.mutate() }}>
        <Form.Control aria-label={vertaalTaal('auto.steam_api_sleutel_7a513190')} type="password" autoComplete="new-password" value={steamSleutel} onChange={e => zetSteamSleutel(e.target.value)} />
        <Button type="submit" disabled={!steamSleutel.trim() || bewaarSleutel.isPending}>{vertaalTaal('auto.opslaan_414388eb')}</Button>
      </Form>
      {bewaarSleutel.isError && <Alert className="mt-2 mb-0" variant="warning">{vertaalTaal('auto.steam_sleutel_opslaan_is_mislukt_56ef97a3')}</Alert>}
    </>}
    {instellingen.data.ingesteld && spel.isPending && <p role="status">{vertaalTaal('auto.steam_informatie_ophalen_8228f5f3')}</p>}
    {instellingen.data.ingesteld && spel.isError && <Alert variant="warning">{vertaalTaal('auto.steam_informatie_kon_niet_worden_opgehaald_ad24f506')}</Alert>}
    {spel.data && <>
      <div className="d-flex flex-wrap gap-2 align-items-baseline"><strong>{spel.data.naam}</strong>{spel.data.score !== null && <span>{spel.data.score}{vertaalTaal('auto.positief_15122e8c')} {spel.data.stemmen?.toLocaleString('nl-NL') ?? 0} {vertaalTaal('auto.beoordelingen_0ab4f9b0')}</span>}<a href={spel.data.url} target="_blank" rel="noopener noreferrer">{vertaalTaal('auto.bekijk_in_de_steam_winkel_fc68be66')}</a></div>
      {spel.data.screenshots.length > 0 && <div className="d-flex flex-wrap gap-2 mt-2">{spel.data.screenshots.map((url,i)=><a key={url} href={url} target="_blank" rel="noopener noreferrer"><img src={url} alt={vertaalTaal('auto.naam_screenshot_waarde2_d60d11f4', { naam: spel.data.naam, waarde2: i+1 })} loading="lazy" style={{maxWidth:240,width:'100%',height:'auto'}} /></a>)}</div>}
    </>}
    {instellingen.data.ingesteld && !spel.data && !spel.isPending && !spel.isError && <p>{vertaalTaal('auto.geen_steam_titel_gevonden_vul_eventueel_zelf_het_app_4545206e')}</p>}
    {instellingen.data.ingesteld && <Form className="d-flex gap-2 mt-3" onSubmit={zoek}><Form.Control type="number" min="1" step="1" aria-label={vertaalTaal('auto.steam_appid_07966605')} placeholder={vertaalTaal('auto.appid_corrigeren_830b99c9')} value={veld} onChange={e=>zetVeld(e.target.value)} /><Button type="submit" variant="outline-primary">{vertaalTaal('auto.appid_gebruiken_8b81a375')}</Button><Button type="button" variant="outline-secondary" onClick={()=>{zetVeld('');zetAppId(undefined);try{sessionStorage.removeItem(opslagSleutel)}catch{}}}>{vertaalTaal('auto.automatisch_d9c2c3a7')}</Button></Form>}
  </Card.Body></Card>
}
