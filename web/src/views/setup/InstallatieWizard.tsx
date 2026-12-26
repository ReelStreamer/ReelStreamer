import { vertaalTaal } from '@/taal'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { api, haal } from '@/api/client'
import type { AchtergrondInstellingen, ExportImportVoorbeeld, PluginManifest, PluginWaarden, TestInrichtingVoorbeeld } from '@/api/typen'
import { verbindingenApi, type VerbindingenWijziging } from '@/api/verbindingen'
import { aanmelden, eersteAccount, type Aanmelding } from '@/onderdelen/aanmelding'
import ServerMapKiezer from '@/onderdelen/ServerMapKiezer'
import Tip from '@/views/oud/instellingen/Tip'
async function base64Bestand(bestand: File): Promise<string> {
  const bytes = new Uint8Array(await bestand.arrayBuffer())
  let binair = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binair += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binair)
}

type ReleaseAsset = { name: string; size: number; browser_download_url: string }
type GitHubRelease = { tag_name: string; assets: ReleaseAsset[] }
type PluginCatalogusItem = { id: string; naam: string; versie: string; bestand: string; bytes: number; sha256: string }
type PluginCatalogusJson = { schemaVersie: number; sleutelId: string | null; handtekening: string | null; plugins: PluginCatalogusItem[] }

const InstallatieWizard = ({ accountsVereist = false, beheerderNodig = false }: { accountsVereist?: boolean; beheerderNodig?: boolean }) => {
  const cache = useQueryClient()
  const [stap, zetStap] = useState(() => beheerderNodig ? 1 : Math.min(6, Math.max(0, Number(sessionStorage.getItem('reelstreamer-wizard-step')) || 0)))
  const [modus, zetModus] = useState<'een' | 'meerdere'>(() => accountsVereist || sessionStorage.getItem('reelstreamer-wizard-modus') === 'meerdere' ? 'meerdere' : 'een')
  const [naam, zetNaam] = useState('')
  const [wachtwoord, zetWachtwoord] = useState('')
  const [code, zetCode] = useState('')
  const [host, zetHost] = useState('')
  const [poort, zetPoort] = useState(563)
  const [ssl, zetSsl] = useState(true)
  const [gebruiker, zetGebruiker] = useState('')
  const [newsWachtwoord, zetNewsWachtwoord] = useState('')
  const [verbindingen, zetVerbindingen] = useState(8)
  const [dagen, zetDagen] = useState('30')
  const [achtergrond, zetAchtergrond] = useState<AchtergrondInstellingen>({ periodeDagen: 30, afbeeldingen: false, beschrijvingen: false, reacties: false, syncMinuten: 5 })
  const [achtergrondGereed, zetAchtergrondGereed] = useState(false)
  const [tmdb, zetTmdb] = useState('')
  const [mdbListSleutel, zetMdbListSleutel] = useState('')
  const [tmdbTestOk, zetTmdbTestOk] = useState(false)
  const [mdbListTestOk, zetMdbListTestOk] = useState(false)
  const [sabUrl, zetSabUrl] = useState('')
  const [sabSleutel, zetSabSleutel] = useState('')
  const [downloadMap, zetDownloadMap] = useState('')
  const [sabTestOk, zetSabTestOk] = useState(false)
  const [pluginPakketten, zetPluginPakketten] = useState<File[]>([])
  const [pluginLijst, zetPluginLijst] = useState<PluginManifest[]>([])
  const [pluginInstellingen, zetPluginInstellingen] = useState<Record<string, PluginWaarden>>({})
  const [pluginWijzigingen, zetPluginWijzigingen] = useState<Record<string, Record<string, unknown>>>({})
  const [pluginLaden, zetPluginLaden] = useState(false)
  const [pluginGereed, zetPluginGereed] = useState(false)
  const [melding, zetMelding] = useState('')
  const [bezig, zetBezig] = useState(false)
  const [testOk, zetTestOk] = useState(false)
  const [adminGemaakt, zetAdminGemaakt] = useState(false)
  const [importOpen, zetImportOpen] = useState(false)
  const [importBestand, zetImportBestand] = useState<File | null>(null)
  const [importWachtwoord, zetImportWachtwoord] = useState('')
  const [importVoorbeeld, zetImportVoorbeeld] = useState<ExportImportVoorbeeld | null>(null)
  const [testJsonVoorbeeld, zetTestJsonVoorbeeld] = useState<TestInrichtingVoorbeeld | null>(null)
  const [testJsonPlugins, zetTestJsonPlugins] = useState<File[]>([])
  const [importPluginDoelen, zetImportPluginDoelen] = useState<string[]>([])
  const [importMelding, zetImportMelding] = useState('')
  const [importBezig, zetImportBezig] = useState(false)
  const [catalogusStatus, zetCatalogusStatus] = useState('')
  const [catalogusAssets, zetCatalogusAssets] = useState<ReleaseAsset[]>([])
  const [catalogusPlugins, zetCatalogusPlugins] = useState<PluginCatalogusItem[]>([])
  const [catalogusSleutelStatus, zetCatalogusSleutelStatus] = useState('')
  const [catalogusTag, zetCatalogusTag] = useState('')

  useEffect(() => { sessionStorage.setItem('reelstreamer-wizard-step', String(stap)) }, [stap])
  useEffect(() => { sessionStorage.setItem('reelstreamer-wizard-modus', modus) }, [modus])
  useEffect(() => {
    void haal<AchtergrondInstellingen>('/api/instellingen/achtergrond').then(instellingen => {
      zetAchtergrond(instellingen)
      zetDagen(instellingen.periodeDagen === null ? '' : String(instellingen.periodeDagen))
    }).catch(() => undefined).finally(() => zetAchtergrondGereed(true))
  }, [])
  useEffect(() => {
    if (!importOpen) return
    let actueel = true
    void (async () => {
      zetCatalogusStatus('Catalogus laden…')
      try {
        const { versie } = await api.gezondheid()
        const response = await fetch('https://api.github.com/repos/ReelStreamer/ReelStreamer/releases?per_page=20', { headers: { Accept: 'application/vnd.github+json' } })
        if (!response.ok) throw new Error(response.status === 404 ? 'De releasecatalogus is nog niet openbaar beschikbaar.' : `Catalogus ophalen mislukt (${response.status}).`)
        const releases = await response.json() as GitHubRelease[]
        const tag = `pc-v${versie}`
        const release = releases.find(r => r.tag_name === tag)
        if (!actueel) return
        zetCatalogusTag(release?.tag_name ?? '')
        const assets = release?.assets.filter(a => a.name.toLowerCase().endsWith('.zip')) ?? []
        zetCatalogusAssets(assets)
        zetCatalogusPlugins([])
        const manifestAsset = release?.assets.find(a => a.name === 'plugins-catalogus.json')
        if (manifestAsset) {
          const catalogusResponse = await fetch(manifestAsset.browser_download_url)
          if (!catalogusResponse.ok) throw new Error('De plugincatalogus kon niet worden opgehaald.')
          const catalogus = await catalogusResponse.json() as PluginCatalogusJson
          if (catalogus.schemaVersie !== 1 || !Array.isArray(catalogus.plugins)) throw new Error('De plugincatalogus heeft een onbekend formaat.')
          if (actueel) {
            zetCatalogusPlugins(catalogus.plugins)
            zetCatalogusSleutelStatus(catalogus.sleutelId && catalogus.handtekening ? 'handtekening aanwezig; controle is nog niet actief' : 'ondertekeningssleutel nog niet ingesteld')
          }
        }
        zetCatalogusStatus(release ? `Release ${tag}` : `Voor deze serverversie (${tag}) is nog geen release gevonden.`)
      } catch (error) {
        if (actueel) zetCatalogusStatus(error instanceof Error ? error.message : 'De releasecatalogus is niet bereikbaar.')
      }
    })()
    return () => { actueel = false }
  }, [importOpen])
  const laadPluginInstellingen = async () => {
    zetPluginLaden(true)
    try {
      const plugins = await api.plugins()
      const waarden = await Promise.all(plugins.map(async plugin => [plugin.id, await api.pluginInstellingen(plugin.id)] as const))
      zetPluginLijst(plugins)
      zetPluginInstellingen(Object.fromEntries(waarden))
      zetPluginWijzigingen({})
      zetPluginGereed(true)
    } finally { zetPluginLaden(false) }
  }
  useEffect(() => {
    if (stap === 5 && !pluginGereed && !pluginLaden) void laadPluginInstellingen().catch(fout => zetMelding(fout instanceof Error ? fout.message : 'Plugininstellingen laden is mislukt.'))
  }, [stap, pluginGereed, pluginLaden])
  useEffect(() => {
    void haal<{ nodig: boolean; accountsAan: boolean; heeftGebruikers: boolean }>('/api/instellen/status').then(status => {
      if (status.accountsAan) { zetModus('meerdere'); zetAdminGemaakt(true) }
      else if (status.heeftGebruikers) { zetModus('meerdere') }
    }).catch(() => undefined)
  }, [])

  const bewaarSpots = () => haal<void>('/api/instellingen/achtergrond', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...achtergrond, periodeDagen: dagen.trim() ? Math.max(1, Number(dagen)) : null }) })

  const afronden = async () => {
    zetBezig(true)
    try {
      await haal<void>('/api/instellen/voltooien', { method: 'POST' })
      sessionStorage.removeItem('reelstreamer-wizard-step')
      sessionStorage.removeItem('reelstreamer-wizard-modus')
      cache.setQueryData(['installatie-status'], { nodig: false, accountsAan: modus === 'meerdere' })
      window.location.hash = '#/'
    } catch (fout) { zetMelding(fout instanceof Error ? fout.message : 'Afronden is mislukt.') }
    finally { zetBezig(false) }
  }

  const toonImportVoorbeeld = async () => {
    if (!importBestand) return
    if (importBestand.size > 20 * 1024 * 1024) { zetImportMelding('Het bestand is groter dan 20 MB.'); return }
    zetImportBezig(true)
    zetImportMelding('')
    zetImportVoorbeeld(null)
    zetTestJsonVoorbeeld(null)
    try {
      const bestand = await base64Bestand(importBestand)
      if (importBestand.name.toLowerCase().endsWith('.json')) {
        zetTestJsonVoorbeeld(await api.installatieTestJsonVoorbeeld(bestand, code || undefined))
      } else {
        if (!importWachtwoord) throw new Error('Voer het exportwachtwoord in.')
        const voorbeeld = await api.installatieImportVoorbeeld({ wachtwoord: importWachtwoord, bestand }, code || undefined)
        zetImportVoorbeeld(voorbeeld)
        zetImportPluginDoelen(voorbeeld.pluginIds.filter(id => !voorbeeld.ontbrekendePlugins.includes(id)))
      }
      zetImportMelding('Controle klaar. Er is nog niets gewijzigd.')
    } catch (error) { zetImportMelding(error instanceof Error ? error.message : 'De export kon niet worden gecontroleerd.') }
    finally { zetImportBezig(false) }
  }

  const importeerInstellingen = async () => {
    if (!importBestand || (!importVoorbeeld && !testJsonVoorbeeld)) return
    zetImportBezig(true)
    zetImportMelding('')
    try {
      const bestand = await base64Bestand(importBestand)
      if (importBestand.name.toLowerCase().endsWith('.json')) await api.installatieTestJsonImporteren(importBestand, testJsonPlugins, code || undefined)
      else await api.installatieImporteren({ wachtwoord: importWachtwoord, bestand, pluginDoelen: importPluginDoelen }, code || undefined)
      zetImportWachtwoord('')
      zetImportMelding('Instellingen geïmporteerd. De wizard wordt opnieuw geladen…')
      window.setTimeout(() => window.location.reload(), 700)
    } catch (error) { zetImportMelding(error instanceof Error ? error.message : 'Instellingen importeren is mislukt.') }
    finally { zetImportBezig(false) }
  }

  const verder = async () => {
    zetMelding('')
    zetBezig(true)
    try {
      if (stap === 1 && modus === 'meerdere' && !adminGemaakt) {
        const status = await haal<{ heeftGebruikers: boolean }>('/api/instellen/status')
        let sessie: Aanmelding
        if (status.heeftGebruikers) sessie = await api.accountModusWijzigen({ modus: 'meerdere', naam: naam.trim(), wachtwoord })
        else {
          await eersteAccount(naam.trim(), wachtwoord, code || undefined)
          sessie = await aanmelden(naam.trim(), wachtwoord)
        }
        cache.setQueryData(['aanmelding'], sessie)
        zetAdminGemaakt(true)
        zetWachtwoord('')
        zetCode('')
      }
      if (stap === 2) {
        if (!host.trim()) { zetStap(3); return }
        if (host.trim() && !testOk) throw new Error('Test eerst de nieuwsserver.')
        const waarden: VerbindingenWijziging = { host: host.trim(), poort, ssl, gebruiker: gebruiker.trim() || null, wachtwoord: newsWachtwoord || null, maxVerbindingen: verbindingen, syncVerbindingen: Math.min(2, verbindingen - 1), retentieJaren: null }
        await verbindingenApi.opslaan(waarden)
        zetNewsWachtwoord('')
      }
      if (stap === 3) {
        if (tmdb.trim() && !tmdbTestOk) throw new Error('Test eerst de TMDB-sleutel of sla deze stap over.')
        if (mdbListSleutel.trim() && !mdbListTestOk) throw new Error('Test eerst de MDBList-sleutel of sla deze stap over.')
        await bewaarSpots()
        if (tmdb.trim() || mdbListSleutel.trim()) await haal<void>('/api/instellingen/metadata', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ aan: true, taal: 'nl-NL', sleutel: tmdb.trim() || null, cijferSleutel: mdbListSleutel.trim() || null }) })
        zetTmdb('')
        zetMdbListSleutel('')
      }
      if (stap === 4 && sabUrl.trim()) {
        if (!sabTestOk) throw new Error('Test eerst de SABnzbd-verbinding.')
      }
      if (stap === 4) {
        await haal<void>('/api/instellingen/downloadmap', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: downloadMap.trim() || null }) })
      }
      if (stap === 4 && sabUrl.trim()) {
        await haal<void>('/api/instellingen/sabnzbd', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: sabUrl.trim(), apiSleutel: sabSleutel || null, sleutelWissen: false, aan: true }) })
        zetSabSleutel('')
      }
      if (stap === 5 && pluginPakketten.length) {
        for (const pakket of pluginPakketten) {
          zetMelding(vertaalTaal('auto.name_installeren_caf2c70b', { name: pakket.name }))
          await api.pluginInstalleren(pakket)
        }
        zetPluginPakketten([])
        await laadPluginInstellingen()
        zetMelding(vertaalTaal('auto.plugins_geinstalleerd_vul_desgewenst_hun_instellinge_e37c4185'))
        return
      }
      if (stap === 5) {
        for (const [id, waarden] of Object.entries(pluginWijzigingen)) {
          if (Object.keys(waarden).length) await api.pluginInstellingenOpslaan(id, waarden)
        }
      }
      zetStap(s => Math.min(s + 1, 6))
    } catch (fout) { zetMelding(fout instanceof Error ? fout.message : 'Opslaan is mislukt.') }
    finally { zetBezig(false) }
  }

  const test = async () => {
    zetMelding('')
    zetBezig(true)
    try {
      const antwoord = await verbindingenApi.test({ host: host.trim(), poort, ssl, gebruiker: gebruiker.trim() || null, wachtwoord: newsWachtwoord || null, maxVerbindingen: verbindingen, syncVerbindingen: Math.min(2, verbindingen - 1), retentieJaren: null })
      zetTestOk(antwoord.ok)
      zetMelding(antwoord.melding)
    } catch (fout) { zetTestOk(false); zetMelding(fout instanceof Error ? fout.message : 'Testen is mislukt.') }
    finally { zetBezig(false) }
  }

  const testSab = async () => {
    zetMelding('')
    zetBezig(true)
    try {
      await haal<{ melding: string }>('/api/instellingen/sabnzbd/test', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ url: sabUrl.trim(), apiSleutel: sabSleutel || null }) })
      zetSabTestOk(true)
      zetMelding(vertaalTaal('auto.sabnzbd_verbinding_geslaagd_58a77d50'))
    } catch (fout) { zetSabTestOk(false); zetMelding(fout instanceof Error ? fout.message : 'SABnzbd-test is mislukt.') }
    finally { zetBezig(false) }
  }

  const testMetaSleutel = async (soort: 'tmdb' | 'mdblist') => {
    zetMelding('')
    zetBezig(true)
    const waarde = soort === 'tmdb' ? tmdb.trim() : mdbListSleutel.trim()
    try {
      const pad = soort === 'tmdb' ? '/api/instellingen/metadata/test' : '/api/instellingen/metadata/cijfer-test'
      const antwoord = await haal<{ melding: string }>(pad, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sleutel: waarde }) })
      if (soort === 'tmdb') zetTmdbTestOk(true); else zetMdbListTestOk(true)
      zetMelding(antwoord.melding)
    } catch (fout) {
      if (soort === 'tmdb') zetTmdbTestOk(false); else zetMdbListTestOk(false)
      zetMelding(fout instanceof Error ? fout.message : 'Sleuteltest is mislukt.')
    } finally { zetBezig(false) }
  }

  const overslaan = async () => {
    if (stap === 3) {
      zetBezig(true)
      zetMelding('')
      try {
        await bewaarSpots()
        zetStap(4)
      } catch (fout) { zetMelding(fout instanceof Error ? fout.message : 'Opslaan is mislukt.') }
      finally { zetBezig(false) }
      return
    }
    if (stap === 4) {
      zetBezig(true)
      zetMelding('')
      try {
        await haal<void>('/api/instellingen/downloadmap', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ map: downloadMap.trim() || null }) })
        zetStap(5)
      } catch (fout) { zetMelding(fout instanceof Error ? fout.message : 'Downloadmap opslaan is mislukt.') }
      finally { zetBezig(false) }
      return
    }
    zetStap(s => s + 1)
  }

  const velden = 'form-control mb-3'
  return <main className="container py-5 nzb-wizard" style={{ maxWidth: 820 }}>
    <div className="nzb-wizard-brand"><svg className="sa-icon" aria-hidden="true"><use href="/icons/sprite.svg#play-circle"></use></svg><span>{vertaalTaal('auto.reelstreamer_62a1a6ba')}</span></div>
    <div className="nzb-wizard-card">
    <h1 className="h3">{vertaalTaal('auto.reelstreamer_instellen_d4191a3e')}</h1>
    <p>{vertaalTaal('auto.stap_4f67786b')} {stap + 1} {vertaalTaal('auto.van_7_daf99243')}</p>
    <div className="nzb-wizard-progress" role="progressbar" aria-label={vertaalTaal('auto.voortgang_installatie_fd19e8fe')} aria-valuemin={1} aria-valuemax={7} aria-valuenow={stap + 1}>{Array.from({ length: 7 }, (_, index) => <span key={index} className={index <= stap ? "actief" : ''} />)}</div>
    {melding && <div className="alert alert-info" role="status">{melding}</div>}
    {stap === 0 && <><h2 className="h5">{vertaalTaal('auto.welkom_f965520c')}</h2><p>{vertaalTaal('auto.we_lopen_samen_de_basisinstellingen_door_optionele_s_e7e93b0e')}</p>
      {!importOpen && <button className="btn btn-outline-primary" type="button" onClick={() => zetImportOpen(true)}>{vertaalTaal('auto.instellingen_importeren_a9f84e3c')}</button>}
      {importOpen && <section className="border rounded p-3 mt-3" aria-label={vertaalTaal('auto.instellingen_importeren_a9f84e3c')}>
        <h3 className="h6">{vertaalTaal('auto.instellingen_importeren_a9f84e3c')}</h3>
        <p>{vertaalTaal('auto.kies_een_versleutelde_export_of_inrichting_json_de_c_e8b8ede3')}</p>
        <label className="form-label" htmlFor="wizard-import-bestand">{vertaalTaal('auto.instellingenbestand_nzbs_of_inrichting_json_9f88442a')}<Tip uitleg="Kies een eerder geëxporteerd .nzbs-bestand of een inrichting.json met instellingen." /></label>
        <input id="wizard-import-bestand" className={velden} type="file" accept=".nzbs,.json,application/json,application/octet-stream" onChange={e => { zetImportBestand(e.target.files?.[0] ?? null); zetImportVoorbeeld(null); zetTestJsonVoorbeeld(null); zetTestJsonPlugins([]); zetImportMelding('') }} />
        {importBestand && !importBestand.name.toLowerCase().endsWith('.json') && <><label className="form-label" htmlFor="wizard-import-wachtwoord">{vertaalTaal('auto.exportwachtwoord_a26e151d')}<Tip bij="instellingen-import-wachtwoord" /></label>
        <input id="wizard-import-wachtwoord" className={velden} type="password" autoComplete="current-password" value={importWachtwoord} onChange={e => { zetImportWachtwoord(e.target.value); zetImportVoorbeeld(null) }} /></>}
        <label className="form-label" htmlFor="wizard-import-code">{vertaalTaal('auto.installatiecode_alleen_nodig_vanaf_een_andere_comput_9d2325e1')}<Tip uitleg="Voor importeren vanaf een andere computer heb je de eenmalige installatiecode uit het serverlog nodig." /></label>
        <input id="wizard-import-code" className={velden} autoComplete="off" value={code} onChange={e => zetCode(e.target.value)} />
        <button className="btn btn-outline-primary" type="button" disabled={importBezig || !importBestand || (!importBestand.name.toLowerCase().endsWith('.json') && !importWachtwoord)} onClick={() => void toonImportVoorbeeld()}>{importBezig ? vertaalTaal('auto.bezig_b620d460') : vertaalTaal('auto.bestand_controleren_30274395')}</button>
        {testJsonVoorbeeld && <div className="mt-3"><h4 className="h6">{vertaalTaal('auto.dit_wordt_teruggezet_fca67cd8')}</h4><ul>{testJsonVoorbeeld.gebruikersmodus === 'meerdere' && <li>{vertaalTaal('auto.gebruikersmodus_en_beheerdersaccount_8edc260f')}</li>}{testJsonVoorbeeld.nieuwsserver && <li>{vertaalTaal('auto.nieuwsserverinstellingen_c5a4c051')}</li>}{testJsonVoorbeeld.metadata && <li>{vertaalTaal('auto.metadata_instellingen_3187da95')}</li>}{testJsonVoorbeeld.downloadMap && <li>{vertaalTaal('auto.downloadmap_28bd4f95')}</li>}{testJsonVoorbeeld.sabnzbd && <li>{vertaalTaal('auto.sabnzbd_instellingen_ff37471c')}</li>}</ul>{testJsonVoorbeeld.pluginZipAantal > 0 && <><p>{vertaalTaal('auto.voeg_de_bij_dit_inrichting_json_bestand_genoemde_plu_f29a3f9b')}<Tip uitleg="Selecteer de plugin-ZIP’s met de bestandsnamen die bij dit inrichting.json horen." /></p><input aria-label={vertaalTaal('auto.plugin_zip_s_voor_inrichting_json_d3f8968d')} className={velden} type="file" accept=".zip,application/zip" multiple onChange={e => zetTestJsonPlugins(Array.from(e.target.files ?? []))} /><small>{testJsonPlugins.map(f => f.name).join(', ') || 'Geen pluginbestanden gekozen.'}</small></>}<button className="btn btn-primary mt-2" type="button" disabled={importBezig || !testJsonVoorbeeld.pluginZipNamen.every(naam => testJsonPlugins.some(f => f.name.toLowerCase() === naam.toLowerCase()))} onClick={() => void importeerInstellingen()}>{vertaalTaal('auto.instellingen_importeren_a9f84e3c')}</button></div>}
        {importVoorbeeld && <div className="mt-3">
          <h4 className="h6">{vertaalTaal('auto.dit_wordt_teruggezet_fca67cd8')}</h4>
          <ul>{importVoorbeeld.nieuwsserver && <li>{vertaalTaal('auto.nieuwsserverinstellingen_c5a4c051')}</li>}{importVoorbeeld.metadata && <li>{vertaalTaal('auto.metadata_instellingen_3187da95')}</li>}{importVoorbeeld.downloadMap && <li>{vertaalTaal('auto.downloadmap_28bd4f95')}</li>}{importVoorbeeld.sabnzbd && <li>{vertaalTaal('auto.sabnzbd_instellingen_ff37471c')}</li>}{importVoorbeeld.geheimen && <li>{vertaalTaal('auto.geheime_instellingen_waarden_blijven_verborgen_25a687a2')}</li>}{importVoorbeeld.accounts && <li>{vertaalTaal('auto.gebruikersaccounts_a676b484')}</li>}</ul>
          {(importVoorbeeld.blokkadesAantal > 0 || importVoorbeeld.bewaardeSpotsAantal > 0) && <p>{importVoorbeeld.blokkadesAantal} {vertaalTaal('auto.blokkades_en_99d9559a')} {importVoorbeeld.bewaardeSpotsAantal} {vertaalTaal('auto.bewaarde_spots_worden_ook_teruggezet_d4c3ac8f')}</p>}
          {importVoorbeeld.pluginIds.length > 0 && <fieldset><legend className="fs-6">{vertaalTaal('auto.plugininstellingen_meenemen_ad75c7fc')}<Tip uitleg="Selecteer welke instellingen van geïnstalleerde plugins je wilt terugzetten." /></legend>{importVoorbeeld.pluginIds.map(id => {
            const ontbreekt = importVoorbeeld.ontbrekendePlugins.includes(id)
            return <div className="form-check" key={id}><input className="form-check-input" id={`wizard-import-plugin-${id}`} type="checkbox" disabled={ontbreekt} checked={importPluginDoelen.includes(id)} onChange={e => zetImportPluginDoelen(ids => e.target.checked ? [...ids, id] : ids.filter(x => x !== id))} /><label className="form-check-label" htmlFor={`wizard-import-plugin-${id}`}>{id}{ontbreekt ? vertaalTaal('auto.plugin_nog_niet_geinstalleerd_cc924bdf') : ''}</label></div>
          })}</fieldset>}
          {importVoorbeeld.ontbrekendePlugins.length > 0 && <p className="mt-2">{vertaalTaal('auto.plugininstellingen_voor_ontbrekende_plugins_worden_o_825b3b17')}</p>}
          {importVoorbeeld.pluginIds.some(id => !importPluginDoelen.includes(id)) && <p>{vertaalTaal('auto.niet_geselecteerd_en_overgeslagen_7f87e76e')} {importVoorbeeld.pluginIds.filter(id => !importPluginDoelen.includes(id)).join(', ')}.</p>}
          <button className="btn btn-primary mt-3" type="button" disabled={importBezig} onClick={() => void importeerInstellingen()}>{vertaalTaal('auto.geselecteerde_instellingen_importeren_a5e96417')}</button>
        </div>}
        {importMelding && <p className="mt-2" role="status">{importMelding}</p>}
        <hr />
        <h4 className="h6">{vertaalTaal('auto.releasecatalogus_e48203c9')}</h4>
        <p>{catalogusStatus}</p>
        {catalogusTag && <><p>{vertaalTaal('auto.bijbehorende_release_359d19f9')} <strong>{catalogusTag}</strong></p>{catalogusPlugins.length > 0 && <><p>{vertaalTaal('auto.plugincatalogus_bevat_0012c205')} {catalogusPlugins.length} {vertaalTaal('auto.plugins_kies_de_zip_s_via_de_releasebestanden_contro_f907aabc')}</p><ul>{catalogusPlugins.map(plugin => {
          const asset = catalogusAssets.find(a => a.name === plugin.bestand) ?? catalogusAssets.find(a => a.name.startsWith('plugins-'))
          return <li key={plugin.id}>{asset && <a href={asset.browser_download_url} target="_blank" rel="noreferrer">{plugin.naam} {plugin.versie}</a>}{!asset && `${plugin.naam} ${plugin.versie}`} {vertaalTaal('auto.sha_256_01e4fe81')} <code>{plugin.sha256}</code></li>
        })}</ul><p role="note">{vertaalTaal('auto.catalogushandtekening_d924c15a')} {catalogusSleutelStatus}{vertaalTaal('auto.controleer_de_zip_handmatig_voordat_je_die_installee_8b843087')}</p></>}{catalogusAssets.length ? <ul>{catalogusAssets.map(asset => <li key={asset.name}><a href={asset.browser_download_url} target="_blank" rel="noreferrer">{asset.name}</a> ({Math.ceil(asset.size / 1024 / 1024)} {vertaalTaal('auto.mb_f35b9085')}</li>)}</ul> : <p>{vertaalTaal('auto.deze_release_bevat_geen_zip_bestanden_067af8b3')}</p>}</>}
        <button className="btn btn-link px-0" type="button" onClick={() => { zetImportOpen(false); zetImportVoorbeeld(null); zetImportWachtwoord(''); zetCode('') }}>{vertaalTaal('auto.terug_naar_nieuw_instellen_b994ae86')}</button>
      </section>}
    </>}
    {stap === 1 && <><h2 className="h5">{accountsVereist ? vertaalTaal('auto.beheerdersaccount_e59f104b') : vertaalTaal('auto.een_of_meerdere_gebruikers_6a56a5f4')}</h2>
      {!accountsVereist && <>
      <label className="form-label" htmlFor="wizard-modus">{vertaalTaal('auto.wie_gebruikt_reelstreamer_669e208d')}<Tip uitleg="Kies één gebruiker voor lokaal gebruik. Kies meerdere gebruikers om met accounts in te loggen." /></label>
      <select id="wizard-modus" className={velden} value={modus} disabled={adminGemaakt} onChange={e => zetModus(e.target.value as 'een' | 'meerdere')}><option value="een">{vertaalTaal('auto.een_gebruiker_alleen_op_deze_computer_ee14f61a')}</option><option value="meerdere">{vertaalTaal('auto.meerdere_gebruikers_met_aanmelden_c81fe956')}</option></select>
      </>}
      {modus === 'meerdere' && adminGemaakt && <p role="status">{vertaalTaal('auto.het_beheerdersaccount_bestaat_al_de_opgeslagen_accou_e26f4f05')}</p>}
      {modus === 'meerdere' && !adminGemaakt && <><label className="form-label" htmlFor="wizard-naam">{vertaalTaal('auto.beheerdersnaam_c6aeb06b')}<Tip uitleg="Kies de naam waarmee je straks als beheerder inlogt." /></label><input id="wizard-naam" className={velden} autoComplete="username" value={naam} onChange={e => zetNaam(e.target.value)} />
        <label className="form-label" htmlFor="wizard-wachtwoord">{vertaalTaal('auto.beheerderswachtwoord_minimaal_10_tekens_ba9eac30')}<Tip uitleg="Kies een wachtwoord van minimaal 10 tekens. Als het account al bestaat, vul dan het huidige wachtwoord in." /></label><input id="wizard-wachtwoord" className={velden} type="password" autoComplete="current-password" value={wachtwoord} onChange={e => zetWachtwoord(e.target.value)} /><small>{vertaalTaal('auto.bestaat_het_account_al_voer_dan_het_huidige_wachtwoo_2ce5940f')}</small>
        <label className="form-label" htmlFor="wizard-code">{vertaalTaal('auto.installatiecode_alleen_nodig_vanaf_een_andere_comput_9d2325e1')}<Tip uitleg="Lees de eenmalige installatiecode in het serverlog. Daarmee bevestig je vanaf een andere computer dat je de eerste beheerder mag aanmaken." /></label><input id="wizard-code" className={velden} autoComplete="off" value={code} onChange={e => zetCode(e.target.value)} /></>}
    </>}
    {stap === 2 && <><h2 className="h5">{vertaalTaal('auto.nieuwsserver_53a9c77b')}</h2><p>{vertaalTaal('auto.de_servergegevens_zijn_nodig_om_spots_te_laden_en_be_e6f11281')}</p>
      <label className="form-label" htmlFor="wizard-host">{vertaalTaal('auto.adres_13857536')}<Tip bij="host" /></label><input id="wizard-host" className={velden} autoComplete="url" value={host} onChange={e => { zetHost(e.target.value); zetTestOk(false) }} />
      <div className="row"><div className="col"><label className="form-label" htmlFor="wizard-poort">{vertaalTaal('auto.poort_749b852b')}<Tip uitleg="Gebruik de poort die je nieuwsprovider opgeeft. Voor TLS is dat vaak 563." /></label><input id="wizard-poort" className={velden} type="number" value={poort} onChange={e => { zetPoort(Number(e.target.value)); zetTestOk(false) }} /></div><div className="col d-flex align-items-center"><div className="form-check"><input id="wizard-tls" className="form-check-input" type="checkbox" checked={ssl} onChange={e => { zetSsl(e.target.checked); zetTestOk(false) }} /><label className="form-check-label" htmlFor="wizard-tls">{vertaalTaal('auto.tls_gebruiken_60c529de')}<Tip bij="ssl" /></label></div></div></div>
      <label className="form-label" htmlFor="wizard-gebruiker">{vertaalTaal('auto.gebruikersnaam_893f2e47')}<Tip bij="gebruiker" /></label><input id="wizard-gebruiker" className={velden} autoComplete="username" value={gebruiker} onChange={e => { zetGebruiker(e.target.value); zetTestOk(false) }} />
      <label className="form-label" htmlFor="wizard-news-wachtwoord">{vertaalTaal('auto.wachtwoord_7b29042f')}<Tip bij="wachtwoord" /></label><input id="wizard-news-wachtwoord" className={velden} type="password" autoComplete="new-password" value={newsWachtwoord} onChange={e => { zetNewsWachtwoord(e.target.value); zetTestOk(false) }} />
      <label className="form-label" htmlFor="wizard-verbindingen">{vertaalTaal('auto.maximaal_aantal_verbindingen_5df3b871')}<Tip bij="maxVerbindingen" /></label>
      <select id="wizard-verbindingen" className="form-select mb-3" value={verbindingen} onChange={e => { zetVerbindingen(Number(e.target.value)); zetTestOk(false) }}>
        {Array.from({ length: 99 }, (_, index) => index + 2).map(aantal => <option key={aantal} value={aantal}>{aantal}</option>)}
      </select>
      <button className="btn btn-outline-primary" type="button" disabled={bezig || !host.trim()} onClick={() => void test()}>{vertaalTaal('auto.test_verbinding_e8494879')}</button>
    </>}
    {stap === 3 && <><h2 className="h5">{vertaalTaal('auto.spots_en_cijfers_b7c30fa1')}</h2><label className="form-label" htmlFor="wizard-dagen">{vertaalTaal('auto.spots_ophalen_van_de_afgelopen_dagen_leeg_alles_58b7be3d')}<Tip uitleg="Met 30 haal je spots van de afgelopen 30 dagen op. Leeg betekent alle beschikbare spots bij je provider. Dit downloadt de bijbehorende bestanden niet." /></label><input id="wizard-dagen" className={velden} type="number" min="1" value={dagen} onChange={e => zetDagen(e.target.value)} />
      <label className="form-label" htmlFor="wizard-tmdb">{vertaalTaal('auto.tmdb_sleutel_optioneel_ee45a8ff')}<Tip uitleg="Een TMDB-sleutel is optioneel en geeft toegang tot posters en filminformatie. Je kunt die later toevoegen." /></label><input id="wizard-tmdb" className={velden} type="password" autoComplete="new-password" value={tmdb} onChange={e => { zetTmdb(e.target.value); zetTmdbTestOk(false) }} /><small>{vertaalTaal('auto.tmdb_levert_filmposters_en_filminformatie_een_sleute_99948120')} <a href="https://www.themoviedb.org/" target="_blank" rel="noreferrer">{vertaalTaal('auto.themoviedb_org_f508ad5a')}</a>.</small><div className="mb-3"><button className="btn btn-outline-primary" type="button" disabled={bezig || !tmdb.trim()} onClick={() => void testMetaSleutel('tmdb')}>{vertaalTaal('auto.tmdb_sleutel_testen_4d1003a2')}</button></div>
      <label className="form-label" htmlFor="wizard-mdblist">{vertaalTaal('auto.mdblist_sleutel_optioneel_8d23a3d5')}<Tip uitleg="Een MDBList-sleutel is optioneel en voegt extra waarderingen voor films en series toe." /></label><input id="wizard-mdblist" className={velden} type="password" autoComplete="new-password" value={mdbListSleutel} onChange={e => { zetMdbListSleutel(e.target.value); zetMdbListTestOk(false) }} /><small>{vertaalTaal('auto.mdblist_levert_aanvullende_filmscores_je_kunt_dit_la_2a5d0e87')}</small><div className="mt-2"><button className="btn btn-outline-primary" type="button" disabled={bezig || !mdbListSleutel.trim()} onClick={() => void testMetaSleutel('mdblist')}>{vertaalTaal('auto.mdblist_sleutel_testen_1f69a3b0')}</button></div></>}
    {stap === 4 && <><h2 className="h5">{vertaalTaal('auto.downloaden_40a239ae')}</h2><p>{vertaalTaal('auto.leeg_laten_gebruikt_de_datamap_van_reelstreamer_je_k_18f500ca')}</p>
      <label className="form-label" htmlFor="wizard-downloadmap">{vertaalTaal('auto.downloadmap_optioneel_a84e2a69')}<Tip uitleg="Kies een map op de server waarop ReelStreamer draait. Laat leeg om de standaardmap in de datamap te gebruiken." /></label><ServerMapKiezer id="wizard-downloadmap" value={downloadMap} onChange={zetDownloadMap} />
      <label className="form-label" htmlFor="wizard-sab-url">{vertaalTaal('auto.sabnzbd_adres_33b5975f')}<Tip uitleg="Vul het volledige adres van SABnzbd in, inclusief poort. Laat leeg als je SABnzbd niet wilt koppelen." /></label><input id="wizard-sab-url" className={velden} type="url" placeholder={vertaalTaal('auto.http_localhost_8080_85e40b5a')} value={sabUrl} onChange={e => { zetSabUrl(e.target.value); zetSabTestOk(false) }} />
      <label className="form-label" htmlFor="wizard-sab-sleutel">{vertaalTaal('auto.sabnzbd_api_sleutel_4aea5990')}<Tip bij="sabnzbd-sleutel" /></label><input id="wizard-sab-sleutel" className={velden} type="password" autoComplete="new-password" value={sabSleutel} onChange={e => { zetSabSleutel(e.target.value); zetSabTestOk(false) }} />
      <button className="btn btn-outline-primary" type="button" disabled={bezig || !sabUrl.trim() || !sabSleutel.trim()} onClick={() => void testSab()}>{vertaalTaal('auto.test_sabnzbd_d76a8d75')}</button></>}
    {stap === 5 && <><h2 className="h5">{vertaalTaal('auto.plugins_847d7bcb')}</h2><p>{vertaalTaal('auto.kies_optioneel_plugin_zip_bestanden_je_vindt_ze_naas_e975c41f')}</p><label className="form-label" htmlFor="wizard-plugins">{vertaalTaal('auto.pluginpakketten_zip_5cf2f867')}<Tip uitleg="Kies eventueel één of meer plugin-ZIP’s uit de ReelStreamer-release. Gebruik alleen bestanden die je vertrouwt." /></label><input id="wizard-plugins" className={velden} type="file" accept=".zip,application/zip" multiple onChange={e => zetPluginPakketten(Array.from(e.target.files ?? []))} />{pluginPakketten.length > 0 && <><ul>{pluginPakketten.map(p => <li key={`${p.name}-${p.size}`}>{p.name}</li>)}</ul><button className="btn btn-outline-primary" type="button" disabled={bezig} onClick={() => void verder()}>{vertaalTaal('auto.plugins_installeren_7097cf84')}</button></>}{pluginLaden && <p role="status">{vertaalTaal('auto.plugininstellingen_laden_d9c19bdc')}</p>}{pluginLijst.map(plugin => <fieldset className="border rounded p-3 mt-3" key={plugin.id}><legend className="float-none w-auto px-2 fs-6">{plugin.naam}</legend>{plugin.omschrijving && <p>{plugin.omschrijving}</p>}{plugin.instellingen?.map(instelling => { const id = `wizard-plugin-${plugin.id}-${instelling.sleutel}`; const waarde = pluginWijzigingen[plugin.id]?.[instelling.sleutel] ?? pluginInstellingen[plugin.id]?.waarden[instelling.sleutel] ?? instelling.standaard ?? ''; const wijzig = (nieuw: unknown) => zetPluginWijzigingen(vorige => { const instellingen = { ...vorige[plugin.id] }; if (nieuw === '' && instelling.soort !== 'aan') delete instellingen[instelling.sleutel]; else instellingen[instelling.sleutel] = nieuw; return { ...vorige, [plugin.id]: instellingen } }); return <div className="mb-3" key={instelling.sleutel}><label className="form-label" htmlFor={id}>{instelling.label}<Tip uitleg={instelling.uitleg || 'Laat de huidige waarde staan als je deze plugininstelling niet wilt wijzigen.'} /></label>{instelling.soort === 'aan' ? <input id={id} type="checkbox" className="form-check-input d-block" checked={Boolean(waarde)} onChange={e => wijzig(e.target.checked)} /> : instelling.soort === 'keuze' ? <select id={id} className={velden} value={String(waarde)} onChange={e => wijzig(e.target.value)}>{(instelling.keuzes ?? []).map(keuze => <option key={keuze}>{keuze}</option>)}</select> : <input id={id} className={velden} type={instelling.soort === 'geheim' ? "password" : instelling.soort === 'getal' ? "number" : "text"} autoComplete={instelling.soort === 'geheim' ? "new-password" : undefined} placeholder={instelling.soort === 'geheim' && pluginInstellingen[plugin.id]?.geheimen[instelling.sleutel] ? '******' : undefined} value={String(waarde)} min={instelling.min ?? undefined} max={instelling.max ?? undefined} onChange={e => wijzig(instelling.soort === 'getal' ? e.target.value === '' ? '' : Number(e.target.value) : e.target.value)} />}</div>})}{!plugin.instellingen?.length && <p className="mb-0">{vertaalTaal('auto.deze_plugin_heeft_geen_instelvelden_05706d7a')}</p>}</fieldset>)}</>}
    {stap === 6 && <><h2 className="h5">{vertaalTaal('auto.klaar_b65c87fe')}</h2><p>{vertaalTaal('auto.de_ingevulde_basis_is_opgeslagen_bibliotheek_en_plug_79b34f8b')}</p><button className="btn btn-primary" type="button" disabled={bezig} onClick={() => void afronden()}>{bezig ? vertaalTaal('auto.even_wachten_581fc827') : vertaalTaal('auto.naar_reelstreamer_f3f7f9c6')}</button></>}
    {stap === 3 && !achtergrondGereed && <p role="status">{vertaalTaal('auto.bestaande_spotinstellingen_laden_24953320')}</p>}
    {stap < 6 && <div className="d-flex gap-2 mt-4">{stap > 0 && <button className="btn btn-outline-secondary" type="button" disabled={bezig} onClick={() => zetStap(s => s - 1)}>{vertaalTaal('auto.terug_904ac238')}</button>}<button className="btn btn-primary" type="button" disabled={bezig || (stap === 1 && modus === 'meerdere' && !adminGemaakt && (!naam.trim() || wachtwoord.length < 10)) || (stap === 3 && !achtergrondGereed) || (stap === 4 && Boolean(sabUrl.trim()) && !sabTestOk)} onClick={() => void verder()}>{bezig ? vertaalTaal('auto.even_wachten_581fc827') : stap === 0 ? vertaalTaal('auto.nieuw_instellen_08d4f913') : stap === 1 && modus === 'meerdere' && !adminGemaakt ? vertaalTaal('auto.beheerder_instellen_en_verder_12a6d18a') : vertaalTaal('auto.verder_07390a85')}</button>{stap >= 2 && stap < 6 && <button className="btn btn-outline-secondary" type="button" disabled={bezig || (stap === 3 && !achtergrondGereed)} onClick={() => void overslaan()}>{vertaalTaal('auto.overslaan_183c0e70')}</button>}</div>}
    </div>
  </main>
}

export default InstallatieWizard
