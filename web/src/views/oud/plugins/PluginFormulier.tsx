import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ApiFout, api } from '../../../api/client'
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
    {plugin.instellingen?.map(instelling => plugin.id === 'ondertitels' && instelling.sleutel === 'volgorde'
      ? <OndertitelBronnen key={instelling.sleutel} waarde={String(Object.hasOwn(wijzigingen, instelling.sleutel) ? wijzigingen[instelling.sleutel] : basis[instelling.sleutel] ?? instelling.standaard ?? '')} onChange={waarde => wijzig(instelling.sleutel, waarde)} />
      : <PluginVeld key={instelling.sleutel} instelling={instelling}
      waarde={Object.hasOwn(wijzigingen, instelling.sleutel) ? wijzigingen[instelling.sleutel] : basis[instelling.sleutel] ?? instelling.standaard ?? ''}
      gewijzigd={Object.hasOwn(wijzigingen, instelling.sleutel)}
      geheimIngesteld={geheimen[instelling.sleutel] === true}
      fout={fouten[instelling.sleutel]}
      onChange={waarde => wijzig(instelling.sleutel, waarde)}
      onWissen={() => wijzig(instelling.sleutel, '', true)}
      onStandaard={() => wijzig(instelling.sleutel, Object.hasOwn(basis, instelling.sleutel) && !Object.is(basis[instelling.sleutel], instelling.standaard) ? null : instelling.standaard)} />)}
    <div><Button type="submit" disabled={!gewijzigd || opslaan.isPending}>{opslaan.isPending ? 'Opslaan…' : 'Opslaan'}</Button></div>
    {melding && <Alert variant={opslaan.isError ? 'danger' : 'success'} role={opslaan.isError ? 'alert' : 'status'} className="mb-0">{melding}</Alert>}
  </form>
}
