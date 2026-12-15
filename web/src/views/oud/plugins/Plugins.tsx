import { vertaalTaal } from '@/taal'
import Paneel from '@/ui/Paneel'
import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'
import { type PluginManifest, type PluginStatus } from '../../../api/typen'
import styles from '../instellingen/Instellingen.module.css'
import ComponentCard from '@/components/ComponentCard'
import { Alert, Badge, Button, Table } from 'react-bootstrap'
import SleepTabs from '@/components/SleepTabs'
import { opTabVolgorde } from '@/components/tabVolgorde'
import MappenForm from './MappenForm'
import StreamerBibliotheek, { streamers } from '@/views/bibliotheek/StreamerBibliotheek'
import { BeschikbarePlugins, PluginBijwerken } from './PluginBijwerken'
import { PluginFormulier } from './PluginFormulier'
import { PluginBeheer } from './PluginBeheer'
import { PluginVerwijderDialoog } from './PluginVerwijderDialoog'

const Teken = ({ naam }: { naam: string }) => <svg className={`sa-icon me-2 ${styles.icoon}`} aria-hidden="true"><use href={`/icons/sprite.svg#${naam}`}></use></svg>

const BALK = 'plugins'
const OVERZICHT = 'overzicht'

export function Plugins({ id: gevraagdeId, overzicht }: { id?: string; overzicht?: boolean } = {}) {
  const cache = useQueryClient()
  const [teVerwijderen, zetTeVerwijderen] = useState<PluginManifest | null>(null)
  const [beheerMelding, zetBeheerMelding] = useState('')
  const server = useQuery({ queryKey: ['gezondheid'], queryFn: api.gezondheid, retry: false, refetchOnWindowFocus: false })
  const plugins = useQuery({ queryKey: ['plugins'], queryFn: api.plugins, retry: false, refetchOnWindowFocus: false })
  const statussen = useQuery({ queryKey: ['plugin-status'], queryFn: api.pluginStatus, retry: false, refetchInterval: 10_000, refetchOnWindowFocus: false })
  const verwijderen = useMutation({
    mutationFn: ({ plugin, gegevens }: { plugin: PluginManifest; gegevens: boolean }) => api.pluginVerwijderen(plugin.id, gegevens),
    onSuccess: async (_data, { plugin }) => { zetBeheerMelding(`${plugin.naam} verwijderd.`); zetTeVerwijderen(null); await Promise.all([cache.invalidateQueries({ queryKey: ['plugins'] }), cache.invalidateQueries({ queryKey: ['plugin-status'] })]) },
  })
  const statusWijzigen = useMutation({
    mutationFn: ({ id, aan }: { id: string; aan: boolean }) => api.pluginStatusInstellen(id, aan),
    // Menu, knoppen en pluginpagina's lezen de pluginlijst bij het laden: ververs, dan klopt alles meteen.
    onSuccess: () => window.location.reload(),
  })
  const statusPerId = new Map((statussen.data ?? []).map(status => [status.id, status]))

  const ids = [OVERZICHT, ...(plugins.data ?? []).map(plugin => plugin.id)]
  const eerste = opTabVolgorde(BALK, ids, tab => tab)[0]
  const id = gevraagdeId ?? (overzicht || eerste === OVERZICHT ? undefined : eerste)
  const overzichtActief = !id && (overzicht || !plugins.isPending)
  const gekozen = id ? plugins.data?.find(plugin => plugin.id === id) : undefined
  const tabKlasse = (actief: boolean) => `nav-link d-flex align-items-center text-body ${actief ? 'active' : ''}`
  const badge = (status?: PluginStatus) => <Badge bg={status?.draait ? "success" : status?.ingeschakeld ? "danger" : "secondary"}>{statusTekst(status)}</Badge>

  return (
    <main className={styles.scherm}>
      <ComponentCard title={<h2>{vertaalTaal('auto.plugins_847d7bcb')} <span className="fw-300"><i>{id ? gekozen?.naam ?? id : vertaalTaal('auto.beheer_e5bcae3c')}</i></span></h2>} toolbox zonderSluiten>
        <div className="panel-content">
          <SleepTabs balk={BALK} label={vertaalTaal('auto.plugins_847d7bcb')}>
            <a key={OVERZICHT} data-tab={OVERZICHT} className={tabKlasse(overzichtActief)} aria-current={overzichtActief ? "page" : undefined} href="#/plugins?tab=overzicht"><Teken naam="grid" />{vertaalTaal('auto.overzicht_794394ff')}</a>
            {plugins.data?.map(plugin => <a key={plugin.id} data-tab={plugin.id} className={tabKlasse(id === plugin.id)} aria-current={id === plugin.id ? "page" : undefined} href={`#/plugins/${encodeURIComponent(plugin.id)}`}><Teken naam="package" />{plugin.naam}</a>)}
          </SleepTabs>
          <div className="border border-top-0 rounded-bottom p-3">
            <div className={`alert alert-success border-0 border-start border-4 border-success bg-success bg-opacity-10 text-body ${styles.intro}`}>
              <p className="mb-1">{id ? gekozen?.omschrijving ?? 'Instellingen van deze plugin.' : vertaalTaal('auto.hier_installeer_zet_je_aan_of_uit_en_verwijder_je_pl_5be0e1e3')}</p>
              <p className="mb-0"><strong>{vertaalTaal('auto.waarom_fc221aa4')}</strong> {vertaalTaal('auto.met_plugins_voeg_je_alleen_de_koppelingen_en_extra_f_db416502')}</p>
            </div>
            <p className="text-muted small" role={server.isError ? "alert" : "status"}>
              {server.isPending ? vertaalTaal('auto.serverstatus_laden_18b875fc') : server.isError ? vertaalTaal('auto.server_niet_bereikbaar_76db3170') : vertaalTaal('auto.server_versie_versie_5e3a2664', { versie: server.data.versie })}
            </p>
            {beheerMelding && <Alert variant="success" role="status">{beheerMelding}</Alert>}
            {plugins.isPending && <p role="status">{vertaalTaal('auto.plugins_laden_97a5a5f5')}</p>}
            {plugins.isError && <Alert variant="danger">{vertaalTaal('auto.de_pluginlijst_kon_niet_worden_geladen_3e171aac')}</Alert>}
            {statusWijzigen.isError && <Alert variant="danger">{statusWijzigen.error.message || 'Pluginstatus wijzigen is mislukt.'}</Alert>}
            {id && plugins.data && !gekozen && <Alert variant="warning">{vertaalTaal('auto.deze_plugin_is_niet_geinstalleerd_0ef4074b')}</Alert>}

            {overzichtActief && <PluginBeheer extra={{
              geinstalleerd: plugins.data && <Paneel titel="Geïnstalleerde plugins">
                {plugins.data.length === 0 ? <p className="mb-0">{vertaalTaal('auto.nog_geen_plugins_installeer_er_hieronder_een_a5ee6cfe')}</p> : <Table hover responsive className="align-middle mb-0">
                  <thead><tr><th>{vertaalTaal('auto.naam_17c26a8a')}</th><th>{vertaalTaal('auto.versie_d2c6c3e1')}</th><th>{vertaalTaal('auto.status_005ef20f')}</th><th>{vertaalTaal('auto.bijwerken_953bdefa')}</th><th><span className="visually-hidden">{vertaalTaal('auto.acties_1d68bc7e')}</span></th></tr></thead>
                  <tbody>{plugins.data.map(plugin => <tr key={plugin.id}>
                    <td><a href={`#/plugins/${encodeURIComponent(plugin.id)}`}>{plugin.naam}</a><div className="small text-muted">{plugin.omschrijving}</div></td>
                    <td>{plugin.versie}</td>
                    <td>{badge(statusPerId.get(plugin.id))}</td>
                    <td><PluginBijwerken id={plugin.id} naam={plugin.naam} /></td>
                    <td className="text-end text-nowrap"><Button size="sm" variant="outline-primary" className="me-2" href={`#/plugins/${encodeURIComponent(plugin.id)}`}>{vertaalTaal('auto.instellen_ac8e857f')}</Button><Button size="sm" variant="outline-danger" aria-label={vertaalTaal('auto.naam_verwijderen_c9bca393', { naam: plugin.naam })} onClick={() => { verwijderen.reset(); zetTeVerwijderen(plugin) }}>{vertaalTaal('auto.verwijderen_f69c8424')}</Button></td>
                  </tr>)}</tbody>
                </Table>}
              </Paneel>,
              beschikbaar: <Paneel titel="Beschikbare plugins"><BeschikbarePlugins /></Paneel>,
            }} />}

            {gekozen && <div className={styles.kolommen}>
              <Paneel titel="Plugin">
                <p>{badge(statusPerId.get(gekozen.id))} <span className="text-muted ms-2">{vertaalTaal('auto.versie_d2c6c3e1')} {gekozen.versie}</span></p>
                {gekozen.gebeurtenissen && gekozen.gebeurtenissen.length > 0 && <p aria-label={vertaalTaal('auto.gebeurtenissen_voor_naam_eff425c3', { naam: gekozen.naam })}>{gekozen.gebeurtenissen.map(g => <Badge key={g} bg="secondary" className="me-1">{g}</Badge>)}</p>}
                <div className="d-flex flex-wrap gap-2">
                  <Button variant="outline-primary" disabled={!statusPerId.get(gekozen.id) || statusWijzigen.isPending} onClick={() => statusWijzigen.mutate({ id: gekozen.id, aan: !statusPerId.get(gekozen.id)?.ingeschakeld })}>{statusPerId.get(gekozen.id)?.ingeschakeld ? vertaalTaal('auto.uitschakelen_bc62885b') : vertaalTaal('auto.inschakelen_e71cd642')}</Button>
                  <Button variant="outline-danger" onClick={() => { verwijderen.reset(); zetTeVerwijderen(gekozen) }}>{vertaalTaal('auto.verwijderen_f69c8424')}</Button>
                </div>
              </Paneel>
              {gekozen.instellingen && gekozen.instellingen.length > 0 && <Paneel titel="Instellingen">{gekozen.id === 'lokalemedia' ? <MappenForm /> : <PluginFormulier key={gekozen.id} plugin={gekozen} />}</Paneel>}
              {gekozen.id === 'wensenlijst' && <Paneel titel="TMDB en cijfers"><p className="mb-0">{vertaalTaal('auto.de_sleutels_vul_je_in_bij_57b3f567')} <a href="#/instellingen?tab=posters">{vertaalTaal('auto.extra_metadata_4724c0f6')}</a>{vertaalTaal('auto.de_wensenlijst_gebruikt_ze_vanzelf_7fa19a9e')}</p></Paneel>}
              {streamers.has(gekozen.id) && <Paneel titel="Bibliotheek"><StreamerBibliotheek key={gekozen.id} id={gekozen.id} /></Paneel>}
            </div>}
          </div>
        </div>
      </ComponentCard>
      {teVerwijderen && <PluginVerwijderDialoog plugin={teVerwijderen} bezig={verwijderen.isPending} fout={verwijderen.isError ? verwijderen.error.message : undefined}
        annuleren={() => { if (!verwijderen.isPending) zetTeVerwijderen(null) }} bevestigen={gegevens => verwijderen.mutate({ plugin: teVerwijderen, gegevens })} />}
    </main>
  )
}

function statusTekst(status?: PluginStatus) {
  if (!status) return 'Status onbekend'
  if (!status.ingeschakeld) return 'Uitgeschakeld'
  if (!status.draait) return status.fout ? `Gestopt: ${status.fout}` : 'Gestopt'
  return status.herstarts > 0 ? `Draait · herstart ${status.herstarts} keer` : 'Draait'
}
