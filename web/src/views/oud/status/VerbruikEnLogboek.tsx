import { vertaalTaal } from '@/taal'
import { useState, type ReactNode } from 'react'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Alert, Badge, Button, ButtonGroup, Form, ProgressBar, Table } from 'react-bootstrap'
import { ApiFout, haal } from '../../../api/client'
import ComponentCard from '@/components/ComponentCard'

type Totaal = { periode: string; gedownload: number; geserveerd: number; stream: number; download: number; nzb: number }
type Regel = { begin: number; eind: number; soort: string; nzbId: string; titel: string; gebruiker: string; bytes: number }
type Melding = { tijd: number; niveau: string; bron: string; tekst: string }
type Per = 'dag' | 'week' | 'maand'

const PER_PAGINA = 20
const SOORT: Record<string, string> = { stream: 'Gekeken', download: 'Download', nzb: 'NZB' }
const NIVEAU: Record<string, [string, string]> = { Information: ['Info', 'secondary'], Warning: ['Waarschuwing', 'warning'], Error: ['Fout', 'danger'], Critical: ['Ernstig', 'danger'] }
const opties = { retry: false, refetchInterval: 30_000, placeholderData: keepPreviousData } as const

function grootte(bytes: number) {
  const eenheden = ['B', 'kB', 'MB', 'GB', 'TB']
  const i = bytes > 0 ? Math.min(eenheden.length - 1, Math.floor(Math.log(bytes) / Math.log(1024))) : 0
  return `${(bytes / 1024 ** i).toLocaleString('nl-NL', { maximumFractionDigits: i > 2 ? 2 : 0 })} ${eenheden[i]}`
}
const tijd = (ms: number) => new Date(ms).toLocaleString('nl-NL', { dateStyle: 'short', timeStyle: 'short' })

function periodeNaam(periode: string, per: Per) {
  const dag = new Date(per === 'maand' ? `${periode}-01T12:00` : `${periode}T12:00`)
  if (per === 'maand') return dag.toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' })
  if (per === 'dag') return dag.toLocaleDateString('nl-NL', { weekday: 'short', day: 'numeric', month: 'short' })
  // De server geeft bij een week de zondag; toon maandag t/m zondag.
  const kort = (d: Date) => d.toLocaleDateString('nl-NL', { day: 'numeric', month: 'short' })
  const maandag = new Date(dag)
  maandag.setDate(dag.getDate() - 6)
  return `${kort(maandag)} – ${kort(dag)}`
}

function Blok({ titel, laden, fout, children }: { titel: string; laden: boolean; fout: unknown; children: ReactNode }) {
  return <ComponentCard title={<h2>{titel}</h2>} toolbox zonderSluiten>
    <div className="panel-content" aria-label={titel}>
      {laden ? <p role="status" className="mb-0">{vertaalTaal('auto.laden_76b3f051')}</p>
        : fout ? <Alert variant="danger" className="mb-0">{fout instanceof ApiFout && fout.status === 403 ? vertaalTaal('auto.alleen_een_beheerder_kan_dit_zien_51c1ea5b') : vertaalTaal('auto.gegevens_konden_niet_worden_geladen_82423e5f')}</Alert>
          : children}
    </div>
  </ComponentCard>
}

export function Verbruik() {
  const [per, setPer] = useState<Per>('dag')
  const [pagina, setPagina] = useState(1)
  const totalen = useQuery({ queryKey: ['verbruik-totalen', per], queryFn: () => haal<Totaal[]>(`/api/verbruik/totalen?per=${per}`), ...opties })
  const lijst = useQuery({ queryKey: ['verbruik', pagina], queryFn: () => haal<{ totaal: number; items: Regel[] }>(`/api/verbruik?pagina=${pagina}&perPagina=${PER_PAGINA}`), ...opties })
  const rijen = [...(totalen.data ?? [])].sort((a, b) => b.periode.localeCompare(a.periode))
  const hoogste = Math.max(1, ...rijen.flatMap(r => [r.gedownload, r.geserveerd]))
  const paginas = Math.max(1, Math.ceil((lijst.data?.totaal ?? 0) / PER_PAGINA))
  const balk = (bytes: number, kleur: string) => <>
    <div>{grootte(bytes)}</div>
    <ProgressBar now={(bytes / hoogste) * 100} variant={kleur} style={{ height: 4 }} />
  </>

  return <>
    <Blok titel="Verbruik" laden={totalen.isPending} fout={totalen.error}>
      <ButtonGroup size="sm" className="mb-2">
        {(['dag', 'week', 'maand'] as const).map(p => <Button key={p} variant={per === p ? "primary" : "outline-secondary"} aria-pressed={per === p} onClick={() => setPer(p)}>{vertaalTaal('auto.per_d0508e44')} {p}</Button>)}
      </ButtonGroup>
      <p className="small text-muted">{vertaalTaal('auto.gedownload_is_wat_de_server_van_usenet_haalt_verstuu_2056d581')}</p>
      <div style={{ maxHeight: '22rem', overflow: 'auto' }}>
        <Table hover responsive className="align-middle mb-0">
          <thead><tr><th>{vertaalTaal('auto.periode_ff7c3253')}</th><th>{vertaalTaal('auto.gedownload_8c494485')}</th><th>{vertaalTaal('auto.verstuurd_ec33c519')}</th><th className="text-end">{vertaalTaal('auto.gekeken_ddf6b115')}</th><th className="text-end">{vertaalTaal('auto.downloads_539307de')}</th><th className="text-end">{vertaalTaal('auto.nzb_67be7e69')}</th></tr></thead>
          <tbody>{rijen.map(r => <tr key={r.periode}>
            <td className="text-nowrap">{periodeNaam(r.periode, per)}</td>
            <td style={{ minWidth: '8rem' }}>{balk(r.gedownload, 'info')}</td>
            <td style={{ minWidth: '8rem' }}>{balk(r.geserveerd, 'success')}</td>
            <td className="text-end text-nowrap">{grootte(r.stream)}</td>
            <td className="text-end text-nowrap">{grootte(r.download)}</td>
            <td className="text-end text-nowrap">{grootte(r.nzb)}</td>
          </tr>)}</tbody>
        </Table>
      </div>
    </Blok>
    <Blok titel="Wat is er verstuurd" laden={lijst.isPending} fout={lijst.error}>
      {!lijst.data?.totaal ? <p className="mb-0">{vertaalTaal('auto.nog_niets_verstuurd_78ea4bce')}</p> : <>
        <Table hover responsive className="align-middle">
          <thead><tr><th>{vertaalTaal('auto.wanneer_4e5db91f')}</th><th>{vertaalTaal('auto.titel_09ea0d77')}</th><th>{vertaalTaal('auto.soort_05a1848e')}</th><th>{vertaalTaal('auto.gebruiker_a117d0b3')}</th><th className="text-end">{vertaalTaal('auto.grootte_608818f5')}</th></tr></thead>
          <tbody>{lijst.data.items.map(r => <tr key={`${r.begin}-${r.nzbId}-${r.soort}-${r.gebruiker}`}>
            <td className="text-nowrap">{tijd(r.eind)}</td>
            <td className="text-break"><a href={`#/nzb/${encodeURIComponent(r.nzbId)}`}>{r.titel || r.nzbId}</a></td>
            <td>{SOORT[r.soort] ?? r.soort}</td>
            <td>{r.gebruiker || '—'}</td>
            <td className="text-end text-nowrap">{grootte(r.bytes)}</td>
          </tr>)}</tbody>
        </Table>
        <div className="d-flex align-items-center gap-2">
          <Button size="sm" variant="outline-secondary" disabled={pagina <= 1} onClick={() => setPagina(pagina - 1)}>{vertaalTaal('auto.vorige_3f9ac2f3')}</Button>
          <span className="small">{vertaalTaal('auto.pagina_6ea13ea7')} {pagina} {vertaalTaal('auto.van_9625faa2')} {paginas}</span>
          <Button size="sm" variant="outline-secondary" disabled={pagina >= paginas} onClick={() => setPagina(pagina + 1)}>{vertaalTaal('auto.volgende_2c6c48c3')}</Button>
        </div>
      </>}
    </Blok>
  </>
}

// Zonder https (een ander apparaat in je netwerk) bestaat navigator.clipboard niet.
async function naarKlembord(tekst: string) {
  if (navigator.clipboard) return navigator.clipboard.writeText(tekst)
  const vak = document.createElement('textarea')
  vak.value = tekst
  document.body.append(vak)
  vak.select()
  const gelukt = document.execCommand('copy')
  vak.remove()
  if (!gelukt) throw new Error('Kopiëren mislukt')
}

export function Logboek() {
  const [gekopieerd, setGekopieerd] = useState('')
  const [niveau, setNiveau] = useState('')
  const [zoek, setZoek] = useState('')
  const [minuten, setMinuten] = useState('')
  const vraag = new URLSearchParams()
  if (niveau) vraag.set('niveau', niveau)
  if (zoek.trim()) vraag.set('zoek', zoek.trim())
  if (minuten) vraag.set('minuten', minuten)
  const log = useQuery({ queryKey: ['logboek', niveau, zoek.trim(), minuten], queryFn: () => haal<Melding[]>(`/api/logboek?aantal=200&${vraag}`), ...opties })

  const kopieer = async () => {
    try {
      const antwoord = await fetch(`/api/logboek/bestand?${vraag}`)
      if (!antwoord.ok) throw new Error()
      await naarKlembord(await antwoord.text())
      setGekopieerd('Gekopieerd')
    } catch {
      setGekopieerd('Kopiëren mislukt')
    }
    setTimeout(() => setGekopieerd(''), 3000)
  }

  return <Blok titel="Logboek" laden={log.isPending} fout={log.error}>
    <div className="d-flex flex-wrap gap-2 mb-2">
      <Form.Select size="sm" className="w-auto" aria-label={vertaalTaal('auto.niveau_01a903a3')} value={niveau} onChange={e => setNiveau(e.target.value)}>
        <option value="">{vertaalTaal('auto.alle_meldingen_ec00502a')}</option>
        <option value="Information">{vertaalTaal('auto.info_8fe1e625')}</option>
        <option value="Warning">{vertaalTaal('auto.waarschuwingen_87ae6d43')}</option>
        <option value="Error">{vertaalTaal('auto.fouten_03d37104')}</option>
      </Form.Select>
      <Form.Select size="sm" className="w-auto" aria-label={vertaalTaal('auto.periode_ff7c3253')} value={minuten} onChange={e => setMinuten(e.target.value)}>
        <option value="">{vertaalTaal('auto.alle_tijden_e0158ddf')}</option>
        <option value="15">{vertaalTaal('auto.laatste_15_minuten_38be2f65')}</option>
        <option value="30">{vertaalTaal('auto.laatste_30_minuten_c47b6e4c')}</option>
        <option value="60">{vertaalTaal('auto.laatste_uur_c40f4713')}</option>
        <option value="360">{vertaalTaal('auto.laatste_6_uur_cae8c061')}</option>
      </Form.Select>
      <Form.Control size="sm" className="w-auto" type="search" placeholder={vertaalTaal('auto.zoeken_45b4b559')} aria-label={vertaalTaal('auto.zoeken_in_het_logboek_cba92b7c')} value={zoek} onChange={e => setZoek(e.target.value)} />
      <a className="btn btn-sm btn-outline-primary" href={`/api/logboek/bestand?${vraag}`} download="reelstreamer-logboek.txt">{vertaalTaal('auto.downloaden_40a239ae')}</a>
      <Button size="sm" variant="outline-primary" onClick={() => void kopieer()}>{gekopieerd || 'Kopiëren'}</Button>
    </div>
    {!log.data?.length ? <p className="mb-0">{vertaalTaal('auto.geen_meldingen_87f4be0f')}</p> : <div style={{ maxHeight: '28rem', overflow: 'auto' }}>
      <Table hover responsive size="sm" className="align-middle mb-0">
        <thead><tr><th>{vertaalTaal('auto.tijd_fee75368')}</th><th>{vertaalTaal('auto.niveau_01a903a3')}</th><th>{vertaalTaal('auto.melding_2f8159e9')}</th></tr></thead>
        <tbody>{log.data.map((m, i) => <tr key={`${m.tijd}-${i}`}>
          <td className="text-nowrap">{tijd(m.tijd)}</td>
          <td><Badge bg={NIVEAU[m.niveau]?.[1] ?? 'secondary'}>{NIVEAU[m.niveau]?.[0] ?? m.niveau}</Badge></td>
          <td className="text-break"><div className="small text-muted">{m.bron}</div><div style={{ whiteSpace: 'pre-wrap' }}>{m.tekst}</div></td>
        </tr>)}</tbody>
      </Table>
    </div>}
  </Blok>
}
