import { Fragment, useState } from 'react'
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
  const opslaan = useMutation({
    mutationFn: (waarden: Record<string, unknown>) => api.pluginInstellingenOpslaan(plugin.id, waarden),
    onSuccess: async () => {
      setWijzigingen({})
      setFouten({})
      setMelding('Instellingen opgeslagen.')
      await client.invalidateQueries({ queryKey })
    },
    onError: (fout) => {
      setMelding(fout instanceof ApiFout ? fout.message : 'Instellingen opslaan mislukt.')
      setFouten(fout instanceof ApiFout ? fout.fouten ?? {} : {})
    },
  })

  const basis = instellingen.data?.waarden ?? {}
  const geheimen = instellingen.data?.geheimen ?? {}
  const wijzig = (sleutel: string, waarde: unknown, explicietWissen = false) => {
    setWijzigingen(vorige => {
      const nieuw = { ...vorige }
      const schema = plugin.instellingen?.find(i => i.sleutel === sleutel)
      const oorspronkelijk = Object.hasOwn(basis, sleutel) ? basis[sleutel] : schema?.standaard
      if ((schema?.soort === 'geheim' && waarde === '' && !explicietWissen) || Object.is(waarde, oorspronkelijk)) delete nieuw[sleutel]
      else nieuw[sleutel] = waarde
      return nieuw
    })
    setFouten(vorige => { const nieuw = { ...vorige }; delete nieuw[sleutel]; return nieuw })
    setMelding('')
  }

  if (instellingen.isPending) return <p role="status">Instellingen laden…</p>
  if (instellingen.isError) return <p role="alert">Instellingen van {plugin.naam} konden niet worden geladen.</p>

  const gewijzigd = Object.keys(wijzigingen).length > 0
  return <form className={styles.velden} onSubmit={e => { e.preventDefault(); if (gewijzigd) opslaan.mutate(wijzigingen) }}>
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
      const reden = bronAangepast ? 'Sla deze bron eerst op om de verbinding te testen.' : !ingesteld ? (bitmagnet ? 'Vul de URL in en sla de bron op.' : 'Vul de URL en API-sleutel in en sla de bron op.') : undefined
      return <Fragment key={instelling.sleutel}>{veld}<TorznabBronTest nummer={nummer} reden={reden} /></Fragment>
    })}
    <div><Button type="submit" disabled={!gewijzigd || opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</Button></div>
    {melding && <Alert variant={opslaan.isError ? 'danger' : 'success'} role={opslaan.isError ? 'alert' : 'status'} className="mb-0">{melding}</Alert>}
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
