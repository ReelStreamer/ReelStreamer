import { Fragment, useCallback, useEffect, useRef, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiFout, api, haal } from '../../../api/client'
import { type PluginManifest } from '../../../api/typen'
import styles from '../instellingen/Instellingen.module.css'
import { Alert, Button } from 'react-bootstrap'
import { OndertitelBronnen } from './OndertitelBronnen'
import { PluginVeld } from './PluginVeld'

export function PluginFormulier({ plugin }: { plugin: PluginManifest }) {
  const client = useQueryClient()
  const queryKey = ['plugin-instellingen', plugin.id]
  const instellingen = useQuery({ queryKey, queryFn: () => api.pluginInstellingen(plugin.id), retry: false })
  const [wijzigingen, setWijzigingen] = useState<Record<string, unknown>>({})
  const [fouten, setFouten] = useState<Record<string, string>>({})
  const [melding, setMelding] = useState('')
  const laatstePoging = useRef<Record<string, unknown> | null>(null)
  const inVlucht = useRef<Record<string, unknown> | null>(null)
  const opslaan = useMutation({
    scope: { id: `plugin-instellingen-${plugin.id}` },
    mutationFn: (waarden: Record<string, unknown>) => api.pluginInstellingenOpslaan(plugin.id, waarden),
    onSuccess: async (_, verzonden) => {
      await client.invalidateQueries({ queryKey })
      setWijzigingen(vorige => Object.fromEntries(
        Object.entries(vorige).filter(([sleutel, waarde]) => !Object.hasOwn(verzonden, sleutel) || !Object.is(waarde, verzonden[sleutel])),
      ))
      setFouten({})
      setMelding('Instellingen opgeslagen.')
    },
    onError: (fout) => {
      setMelding(fout instanceof ApiFout ? fout.message : 'Instellingen opslaan mislukt.')
      setFouten(fout instanceof ApiFout ? fout.fouten ?? {} : {})
    },
    onSettled: () => { inVlucht.current = null },
  })
  const { mutate, isPending } = opslaan
  const gewijzigd = Object.keys(wijzigingen).length > 0
  const bewaar = useCallback(() => {
    if (!gewijzigd || inVlucht.current || laatstePoging.current === wijzigingen) return
    laatstePoging.current = wijzigingen
    inVlucht.current = wijzigingen
    mutate(wijzigingen)
  }, [gewijzigd, mutate, wijzigingen])

  useEffect(() => {
    if (!gewijzigd || isPending) return
    const timer = window.setTimeout(bewaar, 400)
    return () => window.clearTimeout(timer)
  }, [bewaar, gewijzigd, isPending])

  const basis = instellingen.data?.waarden ?? {}
  const geheimen = instellingen.data?.geheimen ?? {}
  const wijzig = (sleutel: string, waarde: unknown, explicietWissen = false) => {
    setWijzigingen(vorige => {
      const nieuw = { ...vorige }
      const schema = plugin.instellingen?.find(i => i.sleutel === sleutel)
      const oorspronkelijk = Object.hasOwn(basis, sleutel) ? basis[sleutel] : schema?.standaard
      const aangevraagd = inVlucht.current && Object.hasOwn(inVlucht.current, sleutel)
      if ((schema?.soort === 'geheim' && waarde === '' && !explicietWissen) || (!aangevraagd && Object.is(waarde, oorspronkelijk))) delete nieuw[sleutel]
      else nieuw[sleutel] = waarde
      return nieuw
    })
    setFouten(vorige => { const nieuw = { ...vorige }; delete nieuw[sleutel]; return nieuw })
    setMelding('')
  }

  if (instellingen.isPending) return <p role="status">Instellingen laden…</p>
  if (instellingen.isError) return <p role="alert">Instellingen van {plugin.naam} konden niet worden geladen.</p>

  return <form className={styles.velden} onSubmit={e => { e.preventDefault(); bewaar() }} onBlur={bewaar}>
    {plugin.instellingen?.map(instelling => {
      if (plugin.id === 'ondertitels' && instelling.sleutel === 'volgorde')
        return <OndertitelBronnen key={instelling.sleutel} waarde={String(Object.hasOwn(wijzigingen, instelling.sleutel) ? wijzigingen[instelling.sleutel] : basis[instelling.sleutel] ?? instelling.standaard ?? '')} onChange={waarde => wijzig(instelling.sleutel, waarde)} />
      const veld = <PluginVeld instelling={instelling}
        waarde={Object.hasOwn(wijzigingen, instelling.sleutel) ? wijzigingen[instelling.sleutel] : basis[instelling.sleutel] ?? instelling.standaard ?? ''}
        gewijzigd={Object.hasOwn(wijzigingen, instelling.sleutel)}
        geheimIngesteld={geheimen[instelling.sleutel] === true}
        fout={fouten[instelling.sleutel]}
        onChange={waarde => wijzig(instelling.sleutel, waarde)}
        onWissen={() => wijzig(instelling.sleutel, '', true)}
        onStandaard={() => wijzig(instelling.sleutel, Object.hasOwn(basis, instelling.sleutel) && !Object.is(basis[instelling.sleutel], instelling.standaard) ? null : instelling.standaard)} />
      const bron = plugin.id === 'torznabsearch' ? /^bron([1-5])Sleutel$/.exec(instelling.sleutel) : null
      if (!bron) return <Fragment key={instelling.sleutel}>{veld}</Fragment>
      const nummer = Number(bron[1])
      const bronAangepast = ['Type', 'Naam', 'Url', 'Sleutel'].some(deel => Object.hasOwn(wijzigingen, `bron${nummer}${deel}`))
      const bitmagnet = basis[`bron${nummer}Type`] === 'Bitmagnet'
      const ingesteld = typeof basis[`bron${nummer}Url`] === 'string' && String(basis[`bron${nummer}Url`]).trim() !== '' && (bitmagnet || geheimen[`bron${nummer}Sleutel`] === true)
      const reden = bronAangepast ? 'De verbinding kan worden getest zodra de wijzigingen zijn opgeslagen.' : !ingesteld ? (bitmagnet ? 'Vul de URL in.' : 'Vul de URL en API-sleutel in.') : undefined
      return <Fragment key={instelling.sleutel}>{veld}<TorznabBronTest nummer={nummer} reden={reden} /></Fragment>
    })}
    {isPending && <div role="status">Instellingen opslaan…</div>}
    {!isPending && melding && <Alert variant={opslaan.isError ? 'danger' : 'success'} role={opslaan.isError ? 'alert' : 'status'} className="mb-0">
      {melding}
      {opslaan.isError && Object.keys(fouten).length === 0 && gewijzigd && <Button type="button" size="sm" variant="link" onClick={() => { laatstePoging.current = null; bewaar() }}>Opnieuw proberen</Button>}
    </Alert>}
  </form>
}

function TorznabBronTest({ nummer, reden }: { nummer: number; reden?: string }) {
  const [bezig, zetBezig] = useState(false)
  const [uitslag, zetUitslag] = useState<{ goed: boolean; melding: string }>()
  const test = async () => {
    zetBezig(true); zetUitslag(undefined)
    try { const antwoord = await haal<{ goed: boolean; melding: string }>(`/api/plugin/torznabsearch/test/${nummer}`, { method: 'POST' }); zetUitslag(antwoord) }
    catch (e) { zetUitslag({ goed: false, melding: e instanceof Error ? e.message : 'Verbindingstest mislukt.' }) }
    finally { zetBezig(false) }
  }
  return <div className="mb-3">
    <Button type="button" size="sm" variant="outline-primary" disabled={bezig || Boolean(reden)} onClick={() => void test()}>{bezig ? 'Verbinding testen…' : `Bron ${nummer}: test verbinding`}</Button>
    {reden && <div className="form-text">{reden}</div>}
    {uitslag && <Alert variant={uitslag.goed ? 'success' : 'danger'} role={uitslag.goed ? 'status' : 'alert'} className="mt-2 mb-0 py-2">{uitslag.melding}</Alert>}
  </div>
}
