// De videobestanden van een serie als afleveringenlijst, met per aflevering afspelen en downloaden.
import { vertaalTaal } from '@/taal'
import { useQuery } from '@tanstack/react-query'
import { useNavigate } from 'react-router'
import { Alert, Button, ListGroup } from 'react-bootstrap'
import { grootte } from '@/onderdelen/opmaak'
import type { NzbInfo } from '@/api/typen'
import DownloadBestandKnop from '@/onderdelen/DownloadBestandKnop'

type Bestand = { naam: string; bytes: number | null }
type Inhoud = { bestanden?: { naam: string; grootte: number | null }[]; melding?: string }

const VIDEO = /\.(mkv|mp4|m4v|avi|ts|m2ts|webm|mov|wmv|mpg)$/i
const kort = (naam: string) => naam.split(/[\\/]/).pop() ?? naam

/** "S02E05" of "2x05" in de bestandsnaam. */
function nummer(naam: string): { seizoen: number; aflevering: number } | null {
  const m = /(?:^|[^a-z0-9])(?:s(\d{1,2})[ ._-]?e(\d{1,3})|(\d{1,2})x(\d{2,3}))(?!\d)/i.exec(kort(naam))
  return m ? { seizoen: Number(m[1] ?? m[3]), aflevering: Number(m[2] ?? m[4]) } : null
}

async function inArchief(id: string): Promise<Bestand[]> {
  const antwoord = await fetch(`/api/nzb/${encodeURIComponent(id)}/inhoud`)
  const gegevens = (await antwoord.json().catch(() => null)) as Inhoud | null
  if (!antwoord.ok) throw new Error(gegevens?.melding ?? 'De inhoud van het archief kon niet worden gelezen.')
  return (gegevens?.bestanden ?? []).map((b) => ({ naam: b.naam, bytes: b.grootte }))
}

const echt = (b: Bestand) => VIDEO.test(b.naam) && !/(^|[^a-z])sample([^a-z]|$)/i.test(b.naam)

const Lijst = ({ nzb, titel }: { nzb: NzbInfo; titel: string }) => {
  const navigeer = useNavigate()
  const los = nzb.bestanden.map((b) => ({ naam: b.naam, bytes: b.grootte })).filter(echt)
  const ingepakt = !los.length && nzb.bestanden.some((b) => /\.(rar|r\d{2,3})$/i.test(b.naam))
  const archief = useQuery({ queryKey: ['serie-inhoud', nzb.id], queryFn: () => inArchief(nzb.id), enabled: ingepakt, retry: false, staleTime: Infinity })
  const afleveringen = (ingepakt ? (archief.data ?? []).filter(echt) : los)
    .sort((a, b) => a.naam.localeCompare(b.naam, 'nl', { numeric: true, sensitivity: 'base' }))

  if (archief.isFetching) return <p role="status" className="mb-0">{vertaalTaal('auto.inhoud_van_het_archief_lezen_2dfc24d8')}</p>
  if (archief.isError) return <Alert variant="warning" className="mb-0">{archief.error.message} {vertaalTaal('auto.gebruik_afspelen_of_ddl_voor_het_hele_pakket_7009445c')}</Alert>
  if (!afleveringen.length) return <p className="mb-0">{vertaalTaal('auto.geen_losse_afleveringen_te_zien_gebruik_afspelen_of__03db926c')}</p>

  const speel = (naam: string) => {
    const n = nummer(naam)
    const params = new URLSearchParams({ titel, bestand: naam, naam: kort(naam).replace(VIDEO, '') })
    if (n) { params.set('seizoen', String(n.seizoen)); params.set('aflevering', String(n.aflevering)) }
    void navigeer(`/afspelen/${encodeURIComponent(nzb.id)}?${params}`)
  }

  return (
    <>
      <p className="fw-bold mb-2">{afleveringen.length} {afleveringen.length === 1 ? vertaalTaal('auto.aflevering_07dbbcf2') : vertaalTaal('auto.afleveringen_fa2e8bc1')}</p>
      <ListGroup>
        {afleveringen.map((b, i) => {
          const n = nummer(b.naam)
          const label = n ? vertaalTaal('auto.s_waarde1_e_waarde2_4dcde980', { waarde1: String(n.seizoen).padStart(2, '0'), waarde2: String(n.aflevering).padStart(2, '0') }) : String(i + 1)
          return (
            <ListGroup.Item key={b.naam} className="d-flex align-items-center gap-3 py-2">
              <strong className="text-nowrap" style={{ minWidth: '4.5rem' }}>{label}</strong>
              <span className="text-break me-auto">
                <span className="d-block">{kort(b.naam).replace(VIDEO, '')}</span>
                {b.bytes !== null && <span className="small text-muted">{grootte(b.bytes)}</span>}
              </span>
              <Button size="sm" variant="success" className="text-nowrap" aria-label={vertaalTaal('auto.label_afspelen_ddc9f287', { label: label })} onClick={() => speel(b.naam)}>{vertaalTaal('auto.afspelen_31410439')}</Button>
              <DownloadBestandKnop nzbId={nzb.id} naam={b.naam} label={label} />
            </ListGroup.Item>
          )
        })}
      </ListGroup>
    </>
  )
}

type Props = { nzb: NzbInfo | undefined; titel: string; laden: boolean; mislukt: boolean }

const Afleveringen = ({ nzb, titel, laden, mislukt }: Props) => {
  if (nzb) return <Lijst key={nzb.id} nzb={nzb} titel={titel} />
  if (laden) return <p role="status" className="mb-0">{vertaalTaal('auto.nzb_ophalen_1f379678')}</p>
  return <p className="mb-0">{mislukt ? vertaalTaal('auto.de_nzb_kon_niet_worden_opgehaald_57c65606') : vertaalTaal('auto.deze_spot_heeft_geen_nzb_01bd7570')}</p>
}

export default Afleveringen
