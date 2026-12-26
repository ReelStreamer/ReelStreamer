import { vertaalTaal } from '@/taal'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '../../../api/client'
import type { PluginStatus, SpotSyncStatus, Uitslag, VideoOmzettingStatus } from '../../../api/typen'
import styles from './ServerStatus.module.css'
import instellingenStijl from '../instellingen/Instellingen.module.css'
import ComponentCard from '@/components/ComponentCard'
import LiveStreams from '@/onderdelen/LiveStreams'
import LiveVerkeer from '@/onderdelen/LiveVerkeer'
import Verplaatsbaar from '@/components/Verplaatsbaar'
import { Logboek, Verbruik } from './VerbruikEnLogboek'
import { Alert, Badge, Button, Table } from 'react-bootstrap'

/** Toont of de server bereikbaar is; ververst elke 30 s. */
export function ServerStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: ['gezondheid'],
    queryFn: api.gezondheid,
    refetchInterval: 30_000,
  })
  const uitslagen = useQuery({ queryKey: ['beschikbaarheid-lijst'], queryFn: api.beschikbaarheidLijst, retry: false, refetchInterval: 60_000 })
  const serverLabel = isPending ? <span className={styles.status}>{vertaalTaal('auto.server_verbinden_7213a979')}</span>
    : isError || data.status !== 'ok' ? <span className={`${styles.status} ${styles.fout}`}>{vertaalTaal('auto.server_niet_bereikbaar_e21c341e')}</span>
      : <span className={`${styles.status} ${styles.ok}`}>{vertaalTaal('auto.server_ok_v_3d750b3c')}{data.versie})</span>
  return <div className={styles.wrap}>
    {serverLabel}
    {Boolean(uitslagen.data?.length) && <details className={styles.overzicht}>
      <summary>{vertaalTaal('auto.usenet_487f39ff')} {uitslagen.data!.length} {vertaalTaal('auto.uitslagen_d92242e9')}</summary>
      <ul>{uitslagen.data!.slice(0, 10).map(r => <li key={r.nzbId}>
        <a href={`#/nzb/${encodeURIComponent(r.nzbId)}`}>{r.compleet ? vertaalTaal('auto.compleet_4db4e46c') : vertaalTaal('auto.waarde1_a377a87f', { waarde1: r.percentage.toLocaleString('nl-NL', { maximumFractionDigits: 1 }) })} · {r.ontbrekend} {vertaalTaal('auto.ontbrekend_474724a9')}</a>
      </li>)}</ul>
    </details>}
  </div>
}

const interval = () => document.visibilityState === 'visible' ? 30_000 : false
const kaartQuery = { refetchInterval: interval, refetchOnWindowFocus: true, retry: false } as const

function Paneel({ titel, laden, fout, children }: { titel: string; laden: boolean; fout: boolean; children: React.ReactNode }) {
  return <ComponentCard title={<h2>{titel}</h2>} toolbox zonderSluiten>
    <div className="panel-content" aria-label={titel}>
      {laden ? <p role="status" className="mb-0">{vertaalTaal('auto.laden_76b3f051')}</p> : fout ? <Alert variant="danger" className="mb-0">{vertaalTaal('auto.gegevens_konden_niet_worden_geladen_82423e5f')}</Alert> : children}
    </div>
  </ComponentCard>
}

const datum = (waarde: string | null) => waarde && Number.isFinite(Date.parse(waarde)) ? new Date(waarde).toLocaleString('nl-NL') : 'Nog niet gesynchroniseerd'

/** Statuspagina met onafhankelijke panelen, zodat één API-storing de andere statusinformatie niet verbergt. */
export function StatusOverzicht() {
  const cache = useQueryClient()
  const server = useQuery({ queryKey: ['dashboard-server'], queryFn: api.gezondheid, ...kaartQuery })
  const video = useQuery<VideoOmzettingStatus>({ queryKey: ['dashboard-video-omzetting'], queryFn: api.videoOmzettingStatus, ...kaartQuery })
  const spots = useQuery<SpotSyncStatus>({ queryKey: ['dashboard-spots'], queryFn: api.spotsSyncStatus, ...kaartQuery })
  const plugins = useQuery<PluginStatus[]>({ queryKey: ['dashboard-plugins'], queryFn: api.pluginStatus, ...kaartQuery })
  const beschikbaarheid = useQuery<Uitslag[]>({ queryKey: ['dashboard-beschikbaarheid'], queryFn: api.beschikbaarheidLijst, ...kaartQuery })
  const synchroniseren = useMutation({
    mutationFn: api.spotsSyncStart,
    onSuccess: () => cache.invalidateQueries({ queryKey: ['dashboard-spots'] }),
  })
  const uitslagen = [...(beschikbaarheid.data ?? [])].sort((a, b) => Date.parse(b.wanneer) - Date.parse(a.wanneer)).slice(0, 10)

  return <main className={instellingenStijl.scherm}>
    <ComponentCard title={<h2>{vertaalTaal('auto.server_status_df6cf078')} <span className="fw-300"><i>{vertaalTaal('auto.hoe_draait_alles_92b50b33')}</i></span></h2>} toolbox zonderSluiten>
      <div className="panel-content">
        <div className={`alert alert-success border-0 border-start border-4 border-success bg-success bg-opacity-10 text-body ${instellingenStijl.intro}`}>
          <p className="mb-1">{vertaalTaal('auto.hier_zie_je_of_de_server_het_ophalen_van_spots_de_pl_e64febac')}</p>
          <p className="mb-0"><strong>{vertaalTaal('auto.waarom_fc221aa4')}</strong> {vertaalTaal('auto.als_iets_niet_werkt_zie_je_hier_snel_welk_onderdeel__47527f20')}</p>
        </div>
        <Verplaatsbaar opslag="status-panelen" blokken={{
          server: <Paneel titel="Server" laden={server.isPending} fout={server.isError}>
            <p className="mb-1"><Badge bg={server.data?.status === 'ok' ? "success" : "danger"}>{server.data?.status === 'ok' ? vertaalTaal('auto.gezond_78d24380') : vertaalTaal('auto.niet_bereikbaar_7c669555')}</Badge></p>
            {server.data?.versie && <p className="mb-0">{vertaalTaal('auto.versie_d2c6c3e1')} {server.data.versie}</p>}
          </Paneel>,
          video: <Paneel titel="Video-omzetting" laden={video.isPending} fout={video.isError}>
            {!video.data?.bericht ? <p className="mb-0">{vertaalTaal('auto.nog_geen_omzetting_geregistreerd_af042ed1')}</p> : <>
              <p className="mb-1 text-break">{video.data.bericht}</p>
              <p className="mb-0 text-muted">{vertaalTaal('auto.laatst_geregistreerd_452edfae')} {datum(video.data.wanneer)}</p>
            </>}
          </Paneel>,
          spots: <Paneel titel="Spots" laden={spots.isPending} fout={spots.isError}>
            <p className="mb-1"><strong>{spots.data?.spots.toLocaleString('nl-NL') ?? 0}</strong> {vertaalTaal('auto.spots_3062580a')}</p>
            <p className="text-muted">{spots.data?.bezig ? vertaalTaal('auto.synchronisatie_bezig_bb8f48e7') : datum(spots.data?.laatsteRonde ?? null)}</p>
            {spots.data?.fout && <Alert variant="danger">{spots.data.fout}</Alert>}
            <Button size="sm" onClick={() => synchroniseren.mutate()} disabled={spots.data?.bezig || synchroniseren.isPending}>
              {synchroniseren.isPending ? vertaalTaal('auto.starten_ba711b52') : vertaalTaal('auto.nu_synchroniseren_aad9df08')}
            </Button>
            {synchroniseren.isError && <Alert variant="danger" className="mt-2 mb-0">{vertaalTaal('auto.synchroniseren_is_niet_gestart_0066a679')}</Alert>}
          </Paneel>,
          plugins: <Paneel titel="Plugins" laden={plugins.isPending} fout={plugins.isError}>
            {!plugins.data?.length ? <p>{vertaalTaal('auto.geen_plugins_geinstalleerd_0af2d3db')}</p> : <Table responsive className="align-middle">
              <thead><tr><th>{vertaalTaal('auto.plugin_038fdf9a')}</th><th>{vertaalTaal('auto.status_005ef20f')}</th><th className="text-end">{vertaalTaal('auto.herstarts_79aa9ca9')}</th></tr></thead>
              <tbody>{plugins.data.map(plugin => <tr key={plugin.id}>
                <td className="text-break">{plugin.id}</td>
                <td><Badge bg={plugin.draait ? "success" : plugin.fout ? "danger" : "secondary"}>{plugin.draait ? vertaalTaal('auto.draait_60206e80') : plugin.fout ? vertaalTaal('auto.fout_a9963853') : vertaalTaal('auto.gestopt_14b90487')}</Badge>{!plugin.draait && plugin.fout && <div className="small text-danger text-break">{plugin.fout}</div>}</td>
                <td className="text-end">{plugin.herstarts}</td>
              </tr>)}</tbody>
            </Table>}
            <a href="#/plugins">{vertaalTaal('auto.pluginbeheer_openen_becb1006')}</a>
          </Paneel>,
          usenet: <Paneel titel="Usenet-check" laden={beschikbaarheid.isPending} fout={beschikbaarheid.isError}>
            {!uitslagen.length ? <p className="mb-0">{vertaalTaal('auto.nog_geen_controles_uitgevoerd_370f522b')}</p> : <Table hover responsive className="align-middle mb-0">
              <thead><tr><th>{vertaalTaal('auto.uitslag_ce587b6a')}</th><th className="text-end">{vertaalTaal('auto.ontbrekend_31c48ac9')}</th><th>{vertaalTaal('auto.gecontroleerd_e01ce306')}</th></tr></thead>
              <tbody>{uitslagen.map(r => <tr key={r.nzbId}>
                <td><a href={`#/nzb/${encodeURIComponent(r.nzbId)}`}><Badge bg={r.compleet ? "success" : "warning"} text={r.compleet ? undefined : "dark"}>{r.compleet ? vertaalTaal('auto.compleet_4db4e46c') : vertaalTaal('auto.waarde1_a377a87f', { waarde1: r.percentage.toLocaleString('nl-NL', { maximumFractionDigits: 1 }) })}</Badge></a></td>
                <td className="text-end">{r.ontbrekend}</td>
                <td className="text-nowrap">{datum(r.wanneer)}</td>
              </tr>)}</tbody>
            </Table>}
          </Paneel>,
          streams: <ComponentCard title={<h2>{vertaalTaal('streams.titel')}</h2>} toolbox zonderSluiten>
            <div className="panel-content"><LiveStreams /></div>
          </ComponentCard>,
          verkeer: <ComponentCard title={<h2>{vertaalTaal('auto.live_verkeer_van_reelstreamer_a60e7fdf')}</h2>} toolbox zonderSluiten>
          <div className="panel-content">
            <p className="text-muted">{vertaalTaal('auto.download_van_usenet_en_upload_van_streams_en_bestand_cfa46978')}</p>
            <LiveVerkeer />
          </div>
        </ComponentCard>,
          verbruik: <Verbruik />,
          logboek: <Logboek />,
        }} kolommen={[
          { naam: 'links', breedte: { xs: 12, lg: 6 }, standaard: ['server', 'spots'] },
          { naam: 'rechts', breedte: { xs: 12, lg: 6 }, standaard: ['video', 'plugins', 'usenet'] },
          { naam: 'breed', breedte: { xs: 12 }, standaard: ['streams', 'verkeer', 'verbruik', 'logboek'] },
        ]} />
      </div>
    </ComponentCard>
  </main>
}
