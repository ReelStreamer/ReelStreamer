import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { verbindingenApi, VeldenFout, type Verbindingen, type VerbindingenWijziging, type VerbindingsTest } from '../../../../api/verbindingen'
import { leesRecenteNzbs } from '../../../../api/recenteNzbs'
import styles from '../Instellingen.module.css'
import SnelheidForm from '../SnelheidForm'
import TranscodeForm from '../TranscodeForm'
import Paneel from '@/ui/Paneel'
import PaneelKolommen from '@/ui/PaneelKolommen'
import { Teken, Veld } from './gedeeld'
import { getalvelden, nntpPresets, beginwaarden } from './verbindingModel'
import { Snelheidstest } from './Snelheidstest'

export function Formulier({ bron, bijwerken, controlePaneel }: { bron: Verbindingen; bijwerken: (waarden: Verbindingen) => void; controlePaneel?: React.ReactNode }) {
  const [waarden, zetWaarden] = useState(() => beginwaarden(bron))
  const [wijzigWachtwoord, zetWijzigWachtwoord] = useState(false)
  const [bezig, zetBezig] = useState<'test' | 'opslaan' | null>(null)
  const [fouten, zetFouten] = useState<Record<string, string>>({})
  const [melding, zetMelding] = useState('')
  const [actieFout, zetActieFout] = useState('')
  const [test, zetTest] = useState<VerbindingsTest | null>(null)
  const [recenteNzbs] = useState(leesRecenteNzbs)

  function wijzig<K extends keyof typeof waarden>(naam: K, waarde: typeof waarden[K]) {
    zetWaarden(huidig => ({ ...huidig, [naam]: waarde }))
    zetFouten(huidig => ({ ...huidig, [naam]: '' }))
    zetMelding('')
    zetActieFout('')
    zetTest(null)
  }

  function foutProps(naam: string) {
    return fouten[naam] ? { 'aria-invalid': true, 'aria-describedby': `${naam}-fout` } : {}
  }

  async function uitvoeren(actie: 'test' | 'opslaan') {
    if (bezig) return
    const invoer: VerbindingenWijziging = {
      ...waarden,
      host: waarden.host.trim(),
      poort: Number(waarden.poort),
      gebruiker: waarden.gebruiker.trim() || null,
      maxVerbindingen: Number(waarden.maxVerbindingen),
      syncVerbindingen: Number(waarden.syncVerbindingen),
      retentieJaren: waarden.retentieJaren === '' ? null : Number(waarden.retentieJaren),
      bijnaam: waarden.bijnaam.trim() || 'Anoniem',
    }
    const ongeldigeGetallen = Object.fromEntries(getalvelden
      .filter(({ naam }) => invoer[naam] !== null && !Number.isSafeInteger(invoer[naam]))
      .map(({ naam }) => [naam, 'Vul een geheel getal in.']))
    if (Object.keys(ongeldigeGetallen).length > 0) {
      zetFouten(ongeldigeGetallen)
      zetActieFout('Controleer de gemarkeerde velden.')
      return
    }

    zetBezig(actie)
    zetFouten({})
    zetMelding('')
    zetActieFout('')
    zetTest(null)

    try {
      if (actie === 'test') {
        zetTest(await verbindingenApi.test(invoer))
        return
      }

      await verbindingenApi.opslaan(invoer)
      // Laat het ingevoerde geheim meteen los zodra de server het heeft verwerkt.
      zetWaarden(huidig => ({ ...huidig, wachtwoord: null }))
      zetWijzigWachtwoord(false)
      zetMelding(vertaalTaal('auto.opgeslagen_b79010e2'))
      try {
        const vernieuwd = await verbindingenApi.lees()
        bijwerken(vernieuwd)
        zetWaarden(beginwaarden(vernieuwd))
      } catch {
        bijwerken({
          ...bron,
          wachtwoordIngesteld: invoer.wachtwoord === null ? bron.wachtwoordIngesteld : invoer.wachtwoord !== '',
        })
        zetActieFout('De opgeslagen instellingen konden niet opnieuw worden geladen.')
      }
    } catch (fout) {
      if (fout instanceof VeldenFout) {
        zetFouten(fout.fouten)
        zetActieFout(fout.message)
      } else {
        zetActieFout(actie === 'test' ? 'De verbindingstest kon niet worden uitgevoerd.' : 'Opslaan is mislukt.')
      }
    } finally {
      zetBezig(null)
    }
  }

  function toonGetal(veld: typeof getalvelden[number]) {
    return (
      <Veld key={veld.naam} naam={veld.naam} label={veld.label} fout={fouten[veld.naam]} kinderen={
        <input className="form-control" id={veld.naam} type="number" min={veld.min} max={'max' in veld ? veld.max : undefined}
          step={1}
          placeholder={veld.naam === 'retentieJaren' ? vertaalTaal('auto.onbekend_66bf06e3') : undefined}
          value={waarden[veld.naam]} onChange={event => wijzig(veld.naam, event.target.value)} {...foutProps(veld.naam)} />
      } />
    )
  }

  const afgeleid = Number(waarden.maxVerbindingen) - Number(waarden.syncVerbindingen)
  const toonIngesteld = bron.wachtwoordIngesteld && !wijzigWachtwoord
  function gebruikVerbindingen(aantal: number) { wijzig('maxVerbindingen', String(aantal)) }
  function verzend(event: { preventDefault(): void }) { event.preventDefault(); void uitvoeren('opslaan') }
  return (
    <>
      <PaneelKolommen opslag="instellingen-panelen-verbindingen" blokken={{
      "Newsserver": <Paneel titel="Newsserver"><form noValidate onSubmit={verzend}><fieldset disabled={bezig !== null} className={styles.velden}>
        <legend className="visually-hidden">{vertaalTaal('auto.newsserver_b802e1c1')}</legend>
        <Veld naam="bijnaam" label={vertaalTaal('auto.bijnaam_632c197d')} fout={fouten.bijnaam} kinderen={
          <div className="input-group"><span className="input-group-text"><Teken naam="smile" /></span><input className="form-control" id="bijnaam" maxLength={64} value={waarden.bijnaam} onChange={event => wijzig('bijnaam', event.target.value)} {...foutProps('bijnaam')} /></div>
        } />
        <Veld naam="provider" label={vertaalTaal('auto.provider_optioneel_b6195a98')} kinderen={
          <select className="form-select" id="provider" value={nntpPresets.findIndex(p => p.host === waarden.host.trim() && String(p.poort) === waarden.poort)} onChange={event => {
            const preset = nntpPresets[Number(event.target.value)]
            if (preset) { wijzig('host', preset.host); wijzig('poort', String(preset.poort)); wijzig('ssl', true) }
          }}>
            <option value="-1">{vertaalTaal('auto.kies_provider_of_vul_handmatig_in_2c5da1c8')}</option>
            {nntpPresets.map((preset, index) => <option key={`${preset.host}:${preset.poort}:${index}`} value={index}>{preset.naam} — {preset.host}:{preset.poort}</option>)}
          </select>
        } />
        <Veld naam="host" label={vertaalTaal('auto.host_302af18f')} fout={fouten.host} kinderen={
          <div className="input-group"><span className="input-group-text"><Teken naam="server" /></span><input className="form-control" id="host" value={waarden.host} onChange={event => wijzig('host', event.target.value)} {...foutProps('host')} /></div>
        } />
        {toonGetal(getalvelden[0])}
        <Veld naam="ssl" label={vertaalTaal('auto.ssl_4519817d')} fout={fouten.ssl} kinderen={
          <span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" id="ssl" type="checkbox" checked={waarden.ssl} onChange={event => wijzig('ssl', event.target.checked)} {...foutProps('ssl')} /></span>
        } />
        {!waarden.ssl && <p className={styles.waarschuwing}>{vertaalTaal('auto.alleen_voor_tests_op_deze_computer_38df7e4d')}</p>}
        </fieldset></form></Paneel>,
      "Account": <Paneel titel="Account"><form noValidate onSubmit={verzend}><fieldset disabled={bezig !== null} className={styles.velden}>
        <legend className="visually-hidden">{vertaalTaal('auto.account_59f8a2fc')}</legend>
        <Veld naam="gebruiker" label={vertaalTaal('auto.gebruikersnaam_893f2e47')} fout={fouten.gebruiker} kinderen={
          <div className="input-group"><span className="input-group-text"><Teken naam="user" /></span><input className="form-control" id="gebruiker" autoComplete="off" value={waarden.gebruiker} onChange={event => wijzig('gebruiker', event.target.value)} {...foutProps('gebruiker')} /></div>
        } />
        <Veld naam="wachtwoord" label={vertaalTaal('auto.wachtwoord_7b29042f')} fout={fouten.wachtwoord} kinderen={
          <div className={styles.wachtwoord}>
            {toonIngesteld
              ? <span id="wachtwoord">******</span>
              : <div className="input-group"><span className="input-group-text"><Teken naam="lock" /></span><input className="form-control" id="wachtwoord" type="password" autoComplete="new-password" value={waarden.wachtwoord ?? ''}
                  onChange={event => wijzig('wachtwoord', event.target.value === '' ? null : event.target.value)} {...foutProps('wachtwoord')} /></div>}
            {toonIngesteld && <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => zetWijzigWachtwoord(true)}>{vertaalTaal('auto.wijzigen_994eb856')}</button>}
            {(bron.wachtwoordIngesteld || waarden.wachtwoord) &&
              <button className="btn btn-sm btn-outline-danger" type="button" onClick={() => { zetWijzigWachtwoord(true); wijzig('wachtwoord', '') }}>{vertaalTaal('auto.wissen_82491d2c')}</button>}
          </div>
        } />
        {waarden.wachtwoord === '' && <p>{vertaalTaal('auto.het_wachtwoord_wordt_gewist_bij_opslaan_982aabd0')}</p>}
        </fieldset></form></Paneel>,
      "Verbindingen": <Paneel titel="Verbindingen"><form noValidate onSubmit={verzend}><fieldset disabled={bezig !== null} className={styles.velden}>
        <legend className="visually-hidden">{vertaalTaal('auto.verbindingen_6cb1ab60')}</legend>
        {getalvelden.slice(1).map(toonGetal)}
        <output className={styles.afgeleid}>{vertaalTaal('auto.streamen_downloaden_f606f9a2')} {afgeleid} {vertaalTaal('auto.verbindingen_b451c940')}</output>
        <div className={styles.acties}>
          <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => void uitvoeren('test')}>{bezig === 'test' ? vertaalTaal('auto.verbinding_testen_209e7cac') : vertaalTaal('auto.test_verbinding_e8494879')}</button>
          <button className="btn btn-primary" type="submit">{bezig === 'opslaan' ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button>
        </div>
      </fieldset></form></Paneel>,
      "Snelheidstest": <Snelheidstest recenteNzbs={recenteNzbs} maximum={bron.maxVerbindingen} gebruik={gebruikVerbindingen} />,
      "Snelheidslimiet": <Paneel titel="Snelheidslimiet"><SnelheidForm /></Paneel>,
      "Transcoding": <Paneel titel="Transcoding"><TranscodeForm /></Paneel>,
      ...(controlePaneel ? { "Usenet-controle": controlePaneel } : {}),
    }} />
      {melding && <p role="status">{melding}</p>}
      {actieFout && <p role="alert" className={styles.fout}>{actieFout}</p>}
      {test && (test.ok
        ? <p role="status">{test.melding} ({test.ms} {vertaalTaal('auto.ms_2280c6e8')}</p>
        : <p role="alert" className={styles.fout}>{test.melding}{test.code !== null && ` (code ${test.code})`}</p>)}
    </>
  )
}
