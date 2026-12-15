import { vertaalTaal } from '@/taal'
import Tip from '../Tip'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '../../../../api/client'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'
import PaneelKolommen from '@/ui/PaneelKolommen'
import { Teken } from './gedeeld'

export function InstellingenMeenemen() {
  const cache = useQueryClient()
  const [exportWachtwoord, zetExportWachtwoord] = useState('')
  const [herhaal, zetHerhaal] = useState('')
  const [importWachtwoord, zetImportWachtwoord] = useState('')
  const [bestand, zetBestand] = useState<File | null>(null)
  const [melding, zetMelding] = useState('')
  const [meldingIsFout, zetMeldingIsFout] = useState(false)
  const exporteren = useMutation({
    mutationFn: api.instellingenExporteren,
    onSuccess: blob => {
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url; link.download = 'reelstreamer-instellingen.nzbs'; link.click(); URL.revokeObjectURL(url)
      zetExportWachtwoord(''); zetHerhaal(''); zetMeldingIsFout(false); zetMelding(vertaalTaal('auto.instellingen_geexporteerd_2e35449d'))
    },
    onError: error => { zetMeldingIsFout(true); zetMelding(error instanceof Error ? error.message : 'Instellingen exporteren mislukt.') },
  })
  const importeren = useMutation({
    mutationFn: async () => api.instellingenImporteren({ wachtwoord: importWachtwoord, bestand: await bestandNaarBase64(bestand!) }),
    onSuccess: async () => {
      zetImportWachtwoord(''); zetBestand(null); zetMeldingIsFout(false); zetMelding(vertaalTaal('auto.instellingen_geimporteerd_instellingen_opnieuw_laden_38f61592'))
      await cache.invalidateQueries({ queryKey: ['instellingen'], refetchType: 'all' })
    },
    onError: error => { zetMeldingIsFout(true); zetMelding(error instanceof Error ? error.message : 'Instellingen importeren mislukt.') },
  })
  const exportGeldig = exportWachtwoord.length >= 8 && exportWachtwoord === herhaal
  const importGeldig = Boolean(bestand && importWachtwoord)
  return <div>
    <h3 className="visually-hidden">{vertaalTaal('auto.instellingen_meenemen_aa9d20a5')}</h3>
    <p>{vertaalTaal('auto.exporteer_een_versleutelde_kopie_of_herstel_instelli_0727463e')}</p>
    <PaneelKolommen opslag="instellingen-panelen-meenemen" blokken={{
      "Exporteren": <Paneel titel="Exporteren"><form className={styles.formulier} onSubmit={event => { event.preventDefault(); if (exportGeldig) exporteren.mutate(exportWachtwoord) }}>
      <h4 className="visually-hidden">{vertaalTaal('auto.exporteren_ffe12313')}</h4>
      <label className="form-label" htmlFor="instellingen-export-wachtwoord">{vertaalTaal('auto.wachtwoord_minimaal_8_tekens_860c6524')}<Tip bij="instellingen-export-wachtwoord" /></label>
      <div className="input-group"><span className="input-group-text"><Teken naam="lock" /></span><input className="form-control" id="instellingen-export-wachtwoord" type="password" autoComplete="new-password" value={exportWachtwoord} onChange={event => zetExportWachtwoord(event.target.value)} /></div>
      <label className="form-label" htmlFor="instellingen-export-herhaal">{vertaalTaal('auto.herhaal_wachtwoord_7fa3ffc4')}<Tip bij="instellingen-export-herhaal" /></label>
      <div className="input-group"><span className="input-group-text"><Teken naam="lock" /></span><input className="form-control" id="instellingen-export-herhaal" type="password" autoComplete="new-password" value={herhaal} onChange={event => zetHerhaal(event.target.value)} /></div>
      <button className="btn btn-primary" type="submit" disabled={!exportGeldig || exporteren.isPending}>{exporteren.isPending ? vertaalTaal('auto.exporteren_04380c6f') : vertaalTaal('auto.instellingen_exporteren_0b29732b')}</button>
    </form></Paneel>,
      "Importeren": <Paneel titel="Importeren"><form className={styles.formulier} onSubmit={event => { event.preventDefault(); if (bestand && importGeldig && window.confirm(vertaalTaal('auto.dit_overschrijft_de_instellingen_doorgaan_acc201b4'))) importeren.mutate() }}>
      <h4 className="visually-hidden">{vertaalTaal('auto.importeren_20c2c5d4')}</h4>
      <label className="form-label" htmlFor="instellingen-import-bestand">{vertaalTaal('auto.exportbestand_19bbad46')}<Tip bij="instellingen-import-bestand" /></label>
      <input className="form-control" id="instellingen-import-bestand" type="file" accept=".nzbs" onChange={event => zetBestand(event.target.files?.[0] ?? null)} />
      <label className="form-label" htmlFor="instellingen-import-wachtwoord">{vertaalTaal('auto.wachtwoord_7b29042f')}<Tip bij="instellingen-import-wachtwoord" /></label>
      <div className="input-group"><span className="input-group-text"><Teken naam="lock" /></span><input className="form-control" id="instellingen-import-wachtwoord" type="password" autoComplete="new-password" value={importWachtwoord} onChange={event => zetImportWachtwoord(event.target.value)} /></div>
      <button className="btn btn-primary" type="submit" disabled={!importGeldig || importeren.isPending}>{importeren.isPending ? vertaalTaal('auto.importeren_84cffbf6') : vertaalTaal('auto.instellingen_importeren_a9f84e3c')}</button>
    </form></Paneel>,
    }} />

    {melding && <p role={meldingIsFout ? "alert" : "status"}>{melding}</p>}
  </div>
}

function bestandNaarBase64(bestand: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const lezer = new FileReader()
    lezer.onerror = () => reject(new Error('Het exportbestand kon niet worden gelezen.'))
    lezer.onload = () => { const resultaat = String(lezer.result ?? ''); const komma = resultaat.indexOf(','); if (komma < 0) reject(new Error('Het exportbestand heeft geen geldige inhoud.')); else resolve(resultaat.slice(komma + 1)) }
    lezer.readAsDataURL(bestand)
  })
}
