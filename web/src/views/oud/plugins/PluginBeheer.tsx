import { vertaalTaal } from '@/taal'
import Paneel from '@/ui/Paneel'
import { useRef, useState, type ReactNode } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'
import styles from '../instellingen/Instellingen.module.css'
import { Alert, Button, Form } from 'react-bootstrap'
import Verplaatsbaar from '@/components/Verplaatsbaar'

function lagereVersie(nieuw: string, oud: string) {
  const a = nieuw.match(/\d+/g)?.map(Number) ?? []
  const b = oud.match(/\d+/g)?.map(Number) ?? []
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if ((a[i] ?? 0) !== (b[i] ?? 0)) return (a[i] ?? 0) < (b[i] ?? 0)
  }
  return false
}

export function PluginBeheer({ extra }: { extra: Record<string, ReactNode> }) {
  const cache = useQueryClient()
  const invoer = useRef<HTMLInputElement>(null)
  const importInvoer = useRef<HTMLInputElement>(null)
  const [melding, zetMelding] = useState('')
  const [meldingIsFout, zetMeldingIsFout] = useState(false)
  const [wachtwoord, zetWachtwoord] = useState('')
  const [herhaal, zetHerhaal] = useState('')
  const [importWachtwoord, zetImportWachtwoord] = useState('')
  const [bestand, zetBestand] = useState<File | null>(null)
  const installeren = useMutation({
    mutationFn: api.pluginInstalleren,
    onSuccess: async ({ plugin, vorigeVersie }) => {
      zetMeldingIsFout(false)
      zetMelding(vorigeVersie === null
        ? `${plugin.naam} ${plugin.versie} geïnstalleerd.`
        : lagereVersie(plugin.versie, vorigeVersie)
          ? `${plugin.naam} teruggezet naar ${plugin.versie} (van ${vorigeVersie}).`
          : `${plugin.naam} bijgewerkt van ${vorigeVersie} naar ${plugin.versie}.`)
      if (invoer.current) invoer.current.value = ''
      await Promise.all([cache.invalidateQueries({ queryKey: ['plugins'] }), cache.invalidateQueries({ queryKey: ['plugin-status'] })])
    },
    onError: fout => { zetMeldingIsFout(true); zetMelding(fout instanceof Error ? fout.message : 'Plugin installeren mislukt.') },
  })
  const exporteren = useMutation({
    mutationFn: api.pluginExporteren,
    onSuccess: blob => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = 'reelstreamer-plugins.nzbsp'
      link.click()
      URL.revokeObjectURL(url)
      zetMeldingIsFout(false)
      zetMelding(vertaalTaal('auto.plugininstellingen_geexporteerd_ca2cb502'))
      zetWachtwoord(''); zetHerhaal('')
    },
    onError: fout => { zetMeldingIsFout(true); zetMelding(fout instanceof Error ? fout.message : 'Exporteren mislukt.') },
  })
  const importeren = useMutation({
    mutationFn: async ({ file, pass }: { file: File; pass: string }) => api.pluginImporteren({ wachtwoord: pass, bestand: await bestandNaarBase64(file) }),
    onSuccess: async ids => {
      zetMeldingIsFout(false)
      zetMelding(ids.length ? `Teruggezet: ${ids.join(', ')}.` : 'Er zijn geen plugins teruggezet.')
      zetImportWachtwoord(''); zetBestand(null)
      if (importInvoer.current) importInvoer.current.value = ''
      await Promise.all([cache.invalidateQueries({ queryKey: ['plugins'] }), cache.invalidateQueries({ queryKey: ['plugin-status'] })])
    },
    onError: fout => { zetMeldingIsFout(true); zetMelding(fout instanceof Error ? fout.message : 'Importeren mislukt.') },
  })

  const selecteerZip = (file?: File) => {
    installeren.reset()
    exporteren.reset()
    importeren.reset()
    zetMeldingIsFout(false)
    zetMelding('')
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.zip')) { zetMeldingIsFout(true); zetMelding(vertaalTaal('auto.kies_een_zip_bestand_39594a2a')); if (invoer.current) invoer.current.value = ''; return }
    installeren.mutate(file)
  }
  const exportGeldig = wachtwoord.length >= 8 && wachtwoord === herhaal
  const importGeldig = Boolean(bestand && importWachtwoord.length > 0)
  return <section aria-label={vertaalTaal('auto.pluginbeheer_ac7bcb4f')}>
    {melding && <Alert variant={meldingIsFout ? "danger" : "success"} role={meldingIsFout ? "alert" : "status"}>{melding}</Alert>}
    <Verplaatsbaar opslag="plugin-panelen" kolommen={[
      { naam: 'breed', breedte: { xs: 12 }, standaard: ['geinstalleerd', 'beschikbaar'] },
      { naam: 'links', breedte: { xs: 12, lg: 6 }, standaard: ['installeren', 'importeren'] },
      { naam: 'rechts', breedte: { xs: 12, lg: 6 }, standaard: ['exporteren'] },
    ]} blokken={{
      ...extra,
      installeren: <Paneel titel="Plugin installeren">
        <Form.Label htmlFor="plugin-zip">{installeren.isPending ? vertaalTaal('auto.installeren_69cd054a') : vertaalTaal('auto.zipbestand_van_de_plugin_d22a44fc')}</Form.Label>
        <input ref={invoer} id="plugin-zip" className="form-control" type="file" accept=".zip,application/zip" aria-label={vertaalTaal('auto.plugin_zipbestand_kiezen_013e6525')} disabled={installeren.isPending} onChange={e => selecteerZip(e.target.files?.[0])} />
        <Form.Text>{vertaalTaal('auto.bestaat_de_plugin_al_dan_wordt_hij_bijgewerkt_de_ins_d8be485c')}</Form.Text>
      </Paneel>,
      exporteren: <Paneel titel="Instellingen exporteren">
        <form className={styles.velden} onSubmit={e => { e.preventDefault(); if (exportGeldig) { installeren.reset(); importeren.reset(); zetMelding(''); zetMeldingIsFout(false); exporteren.mutate(wachtwoord) } }}>
          <div><Form.Label htmlFor="plugin-export-wachtwoord">{vertaalTaal('auto.wachtwoord_minimaal_8_tekens_860c6524')}</Form.Label>
            <Form.Control id="plugin-export-wachtwoord" type="password" autoComplete="new-password" value={wachtwoord} onChange={e => zetWachtwoord(e.target.value)} /></div>
          <div><Form.Label htmlFor="plugin-export-herhaal">{vertaalTaal('auto.herhaal_wachtwoord_7fa3ffc4')}</Form.Label>
            <Form.Control id="plugin-export-herhaal" type="password" autoComplete="new-password" value={herhaal} onChange={e => zetHerhaal(e.target.value)} /></div>
          <div><Button type="submit" disabled={!exportGeldig || exporteren.isPending}>{exporteren.isPending ? vertaalTaal('auto.exporteren_04380c6f') : vertaalTaal('auto.instellingen_exporteren_0b29732b')}</Button></div>
        </form>
      </Paneel>,
      importeren: <Paneel titel="Instellingen importeren">
        <form className={styles.velden} onSubmit={e => { e.preventDefault(); if (bestand && importGeldig) { installeren.reset(); exporteren.reset(); zetMelding(''); zetMeldingIsFout(false); importeren.mutate({ file: bestand, pass: importWachtwoord }) } }}>
          <div><Form.Label htmlFor="plugin-import-bestand">{vertaalTaal('auto.exportbestand_19bbad46')}</Form.Label>
            <input ref={importInvoer} id="plugin-import-bestand" className="form-control" type="file" accept=".nzbsp" onChange={e => zetBestand(e.target.files?.[0] ?? null)} /></div>
          <div><Form.Label htmlFor="plugin-import-wachtwoord">{vertaalTaal('auto.wachtwoord_7b29042f')}</Form.Label>
            <Form.Control id="plugin-import-wachtwoord" type="password" autoComplete="new-password" value={importWachtwoord} onChange={e => zetImportWachtwoord(e.target.value)} /></div>
          <div><Button type="submit" disabled={!importGeldig || importeren.isPending}>{importeren.isPending ? vertaalTaal('auto.importeren_84cffbf6') : vertaalTaal('auto.importeren_20c2c5d4')}</Button></div>
        </form>
      </Paneel>,
    }} />
  </section>
}

function bestandNaarBase64(bestand: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lezer = new FileReader()
    lezer.onerror = () => reject(new Error('Het exportbestand kon niet worden gelezen.'))
    lezer.onload = () => {
      const resultaat = String(lezer.result ?? '')
      const komma = resultaat.indexOf(',')
      if (komma < 0) reject(new Error('Het exportbestand heeft geen geldige inhoud.'))
      else resolve(resultaat.slice(komma + 1))
    }
    lezer.readAsDataURL(bestand)
  })
}
