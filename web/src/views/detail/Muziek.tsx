// De audiobestanden van een release als afspeellijst; elk nummer komt rechtstreeks van de newsserver.
import { vertaalTaal } from '@/taal'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, ListGroup } from 'react-bootstrap'
import { grootte } from '@/onderdelen/opmaak'
import type { NzbInfo } from '@/api/typen'
import { haal } from '@/api/client'
import { inArchief, kort, opVolgorde } from './archief'
import { useMuziekspeler } from '@/onderdelen/muziek/context'
import DownloadBestandKnop from '@/onderdelen/DownloadBestandKnop'
import { streamAdres } from '@/onderdelen/uitpakken'


const AUDIO = /\.(mp3|flac|m4a|aac|ogg|opus|wav)$/i
type MuziekAntwoord = { nummers: { nr: number; schijf: string | null; bestand: string; titel: string; artiest: string | null; album: string | null; jaar: number | null; duurSec: number | null; bytes: number; afspeelbaar: boolean; url: string }[]; hoes: string | null; downloadNodig: boolean; fase: string | null; procent: number | null }
const Hoes = ({ src }: { src: string }) => <img src={src} alt="" loading="lazy" referrerPolicy="no-referrer" width={40} height={40} className="rounded flex-shrink-0" style={{ objectFit: 'cover' }} onError={(e) => { e.currentTarget.style.visibility = 'hidden' }} />

const Post = ({ nzb, hoes }: { nzb: NzbInfo; hoes: string }) => {
  const cache = useQueryClient()
  const plugin = useQuery({ queryKey: ['muziek-plugin', nzb.id], queryFn: () => haal<MuziekAntwoord>(`/api/plugin/muziek/nummers/${encodeURIComponent(nzb.id)}`), retry: false, refetchInterval: q => q.state.data?.downloadNodig && q.state.data.fase && q.state.data.fase !== 'wachten' ? 1000 : false })
  const download = useMutation({ mutationFn: () => haal<unknown>(`/api/plugin/muziek/download/${encodeURIComponent(nzb.id)}`, { method: 'POST' }), onSuccess: () => void cache.invalidateQueries({ queryKey: ['muziek-plugin', nzb.id] }) })
  const { huidig, speel } = useMuziekspeler()
  const los = nzb.bestanden.filter((b) => AUDIO.test(b.naam)).map((b) => ({ naam: b.naam, bytes: b.grootte }))
  const ingepakt = !los.length && nzb.bestanden.some((b) => /\.(rar|r\d{2,3})$/i.test(b.naam))
  const archief = useQuery({ queryKey: ['muziek-inhoud', nzb.id], queryFn: () => inArchief(nzb.id), enabled: ingepakt, retry: false, staleTime: Infinity })
  if (plugin.data) {
    const cover = plugin.data.hoes ?? hoes
    const sporen = plugin.data.nummers.filter((n) => n.afspeelbaar).map((n) => ({ id: n.url, src: n.url, nzbId: nzb.id, bestand: n.bestand, titel: n.titel, hoes: cover }))
    return plugin.data.nummers.length ? <>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2"><span className="fw-bold me-auto">{plugin.data.nummers.length} {plugin.data.nummers.length === 1 ? vertaalTaal('auto.nummer_bbb620ad') : vertaalTaal('auto.nummers_5db5bd7a')}</span><Button size="sm" variant="success" disabled={!sporen.length} onClick={() => speel(sporen, 0)}>{vertaalTaal('auto.alles_afspelen_10738878')}</Button></div>
      <ListGroup>{plugin.data.nummers.map((n) => <ListGroup.Item key={`${n.nr}-${n.bestand}`} active={huidig?.bestand === n.bestand} className="d-flex align-items-center gap-2 py-1">
        <button type="button" className="btn btn-link text-reset text-decoration-none text-start d-flex align-items-center gap-3 flex-grow-1 p-0" disabled={!n.afspeelbaar} onClick={() => { const at = sporen.findIndex(s => s.bestand === n.bestand); if (at >= 0) speel(sporen, at) }}><span style={{ minWidth: '2rem' }}>{n.nr}</span><Hoes src={cover} /><span className="text-break me-auto"><span className="d-block fw-bold">{n.titel}</span><span className="small opacity-75">{[n.artiest,n.album,n.jaar,n.schijf,n.duurSec ? vertaalTaal('auto.waarde1_waarde2_ea48d01e', { waarde1: Math.floor(n.duurSec/60), waarde2: String(n.duurSec%60).padStart(2,'0') }) : '',n.bytes ? grootte(n.bytes) : '',!n.afspeelbaar && 'Niet afspeelbaar in browser'].filter(Boolean).join(' · ')}</span></span></button>
        <DownloadBestandKnop nzbId={nzb.id} naam={n.bestand} label={n.titel} />
      </ListGroup.Item>)}</ListGroup>
    </> : plugin.data.downloadNodig ? <div className="d-flex align-items-center gap-2"><span>{plugin.data.fase && plugin.data.fase !== 'wachten' ? vertaalTaal('auto.fase_waarde2_52b0f10e', { fase: plugin.data.fase, waarde2: plugin.data.procent ?? 0 }) : vertaalTaal('auto.deze_muziek_moet_eerst_worden_uitgepakt_45f3ff25')}</span>{(!plugin.data.fase || plugin.data.fase === 'wachten' || plugin.data.fase === 'fout') && <Button size="sm" variant="success" disabled={download.isPending} onClick={() => download.mutate()}>{download.isPending ? vertaalTaal('auto.starten_ba711b52') : plugin.data.fase === 'fout' ? vertaalTaal('auto.opnieuw_proberen_9cfe9e0d') : vertaalTaal('auto.download_en_uitpakken_bcce0630')}</Button>}</div> : <p className="mb-0">{vertaalTaal('auto.geen_audiobestanden_gevonden_b0d606d0')}</p>
  }
  const nummers = (ingepakt ? (archief.data ?? []).filter((b) => AUDIO.test(b.naam)) : los).sort(opVolgorde)
  const adres = (naam: string) => streamAdres(nzb.id, naam)
  const sporen = nummers.map((n) => ({ id: adres(n.naam), src: adres(n.naam), nzbId: nzb.id, bestand: n.naam, titel: kort(n.naam).replace(AUDIO, ''), hoes }))

  if (archief.isFetching) return <p role="status" className="mb-0">{vertaalTaal('auto.inhoud_van_het_archief_lezen_2dfc24d8')}</p>
  if (archief.isError) return <Alert variant="warning" className="mb-0">{archief.error.message} {vertaalTaal('auto.download_het_album_met_ddl_b8e67f79')}</Alert>
  if (!nummers.length) return <p className="mb-0">{vertaalTaal('auto.geen_afspeelbare_muziekbestanden_gevonden_download_d_6a321875')}</p>

  return (
    <>
      <div className="d-flex flex-wrap align-items-center gap-2 mb-2">
        <span className="fw-bold me-auto">{nummers.length} {nummers.length === 1 ? vertaalTaal('auto.nummer_bbb620ad') : vertaalTaal('auto.nummers_5db5bd7a')}</span>
        <Button size="sm" variant="success" onClick={() => speel(sporen, 0)}>{vertaalTaal('auto.alles_afspelen_10738878')}</Button>
      </div>
      <ListGroup>
        {nummers.map((n, i) => (
          <ListGroup.Item key={n.naam} active={huidig?.id === adres(n.naam)} className="d-flex align-items-center gap-2 py-1">
            <button type="button" className="btn btn-link text-reset text-decoration-none text-start d-flex align-items-center gap-3 flex-grow-1 p-0" aria-current={huidig?.id === adres(n.naam)} onClick={() => speel(sporen, i)}>
              <span style={{ minWidth: '2rem' }}>{i + 1}</span>
              <Hoes src={hoes} />
              <span className="text-break me-auto">
                <span className="d-block fw-bold">{kort(n.naam).replace(AUDIO, '')}</span>
                <span className="small opacity-75">{[n.naam.split(/[\\/]/).slice(0, -1).join(' / '), n.bytes !== null ? grootte(n.bytes) : ''].filter(Boolean).join(' · ')}</span>
              </span>
            </button>
            <DownloadBestandKnop nzbId={nzb.id} naam={n.naam} label={kort(n.naam)} />
          </ListGroup.Item>
        ))}
      </ListGroup>
    </>
  )
}

type Props = { nzb: NzbInfo | undefined; hoes: string; laden: boolean; mislukt: boolean }

const Muziek = ({ nzb, hoes, laden, mislukt }: Props) => {
  if (nzb) return <Post key={nzb.id} nzb={nzb} hoes={hoes} />
  if (laden) return <p role="status" className="mb-0">{vertaalTaal('auto.nzb_ophalen_1f379678')}</p>
  return <p className="mb-0">{mislukt ? vertaalTaal('auto.de_nzb_kon_niet_worden_opgehaald_57c65606') : vertaalTaal('auto.deze_spot_heeft_geen_nzb_01bd7570')}</p>
}

export default Muziek
