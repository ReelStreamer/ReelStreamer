// DDL (zelf downloaden, zonder SABnzbd) voor elke spot in de lijst; Afspelen alleen bij video.
import { vertaalTaal } from '@/taal'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useQuery } from '@tanstack/react-query'
import { Button, Dropdown, Form } from 'react-bootstrap'
import { api } from '@/api/client'
import type { FilmInfo, Spot } from './types'
import { afspeelbaarMet } from '@/onderdelen/afspeelbaar'

const nzbId = async (messageId: string) => (await api.spotNzb(messageId)).id

// Alles in één keer, één bestand, of een eigen selectie als zip.
const BestandenMenu = ({ id, naam, lijst, melding, knop }: { knop: string; id: string; naam: string; lijst: { nr: number; naam: string }[]; melding: string | null }) => {
  const [gekozen, setGekozen] = useState<number[]>([])
  return (
    <Dropdown className="d-inline-block me-1" autoClose="outside">
      <Dropdown.Toggle size="sm" className={knop} variant="primary" title={melding ?? undefined}>{vertaalTaal('auto.opslaan_4f7a183b')}{lijst.length})</Dropdown.Toggle>
      <Dropdown.Menu popperConfig={{ strategy: 'fixed' }} renderOnMount className="py-0 text-start" style={{ maxHeight: '22rem', overflowY: 'auto' }}>
        <div className="sticky-top bg-body border-bottom">
          <Dropdown.Item className="fw-bold" href={api.downloadZipUrl(id, naam)} download>{vertaalTaal('auto.alles_c0cc3178')}{lijst.length} {vertaalTaal('auto.bestanden_zip_9e502955')}</Dropdown.Item>
          <div className="d-flex align-items-center gap-2 px-3 pb-2">
            <Form.Check id={`alles-${id}`} label={vertaalTaal('auto.alles_aanvinken_3ee19c09')} checked={gekozen.length === lijst.length} onChange={(e) => setGekozen(e.target.checked ? lijst.map((b) => b.nr) : [])} />
            {gekozen.length > 0
              ? <a className="btn btn-sm btn-primary ms-auto" href={api.downloadZipUrl(id, naam, gekozen)} download>{vertaalTaal('auto.selectie_1abcfabb')}{gekozen.length})</a>
              : <Button size="sm" className="ms-auto" disabled>{vertaalTaal('auto.selectie_d01a076b')}</Button>}
          </div>
        </div>
        {lijst.map((b) => (
          <div key={b.nr} className="d-flex align-items-center gap-2 px-3 py-1">
            <Form.Check aria-label={vertaalTaal('auto.selecteer_naam_326e9d08', { naam: b.naam })} checked={gekozen.includes(b.nr)} onChange={(e) => setGekozen(e.target.checked ? [...gekozen, b.nr] : gekozen.filter((n) => n !== b.nr))} />
            <a className="text-body text-nowrap" href={api.downloadBestandUrl(id, b.nr)} download={b.naam}>{b.naam}</a>
          </div>
        ))}
      </Dropdown.Menu>
    </Dropdown>
  )
}

const SpotDownloadKnoppen = ({ spot, info, video, meld, kaart }: { kaart?: boolean; spot: Pick<Spot, 'messageId' | 'titel'>; info: FilmInfo | null; video: boolean; meld: (tekst: string) => void }) => {
  const navigeer = useNavigate()
  // Op een kaart: pilvorm en een lichte knop, want daaronder ligt de afbeelding.
  const knop = kaart ? 'kaart-pil' : 'me-1'
  const [id, setId] = useState('')
  const [bezig, setBezig] = useState(false)
  const status = useQuery({
    queryKey: ['download', id],
    queryFn: ({ signal }) => api.downloadStatus(id, signal),
    enabled: Boolean(id),
    refetchInterval: (q) => (['klaar', 'fout'].includes(q.state.data?.fase ?? '') ? false : 1000),
  })
  const d = id ? status.data : undefined
  // De reden van een mislukte download zichtbaar maken.
  useEffect(() => { if (d?.fase === 'fout' && d.melding) meld(d.melding) }, [d?.fase, d?.melding])
  const loopt = Boolean(d && d.fase !== 'klaar' && d.fase !== 'fout')
  const klaar = d?.fase === 'klaar'
  const bestanden = useQuery({ queryKey: ['download-bestanden', id], queryFn: () => api.downloadBestanden(id), enabled: klaar, retry: false })
  const lijst = bestanden.data ?? []

  // Na een klik op DDL start het opslaan vanzelf zodra de server klaar is (meer bestanden: samen als zip).
  const opslaan = useRef(false)
  useEffect(() => {
    if (!opslaan.current || !klaar || bestanden.isPending) return
    opslaan.current = false
    const gevonden = bestanden.data ?? []
    if (!gevonden.length && !d?.video) return
    const link = document.createElement('a')
    link.href = gevonden.length > 1 ? api.downloadZipUrl(id, spot.titel) : gevonden.length ? api.downloadBestandUrl(id, gevonden[0].nr) : api.downloadStreamUrl(id)
    link.download = gevonden.length === 1 ? gevonden[0].naam : ''
    link.click()
  }, [klaar, bestanden.isPending, bestanden.data, d?.video, id, spot.titel])
  useEffect(() => { if (d?.fase === 'fout') opslaan.current = false }, [d?.fase])

  const doe = async (werk: () => Promise<void>) => {
    setBezig(true)
    meld('')
    try { await werk() } catch (e) { meld((e as Error).message) } finally { setBezig(false) }
  }
  const afspelen = () => doe(async () => {
    const nzb = await api.spotNzb(spot.messageId)
    // Echte bestandsnamen kloppen beter dan de titel: een tijdschrift zit vaak als .pdf/.cbr in het archief.
    const echteSoort = afspeelbaarMet(nzb.bestanden.map((b) => b.naam), spot.titel)
    if (echteSoort === 'boek' || echteSoort === 'muziek') { void navigeer(`/detail/${encodeURIComponent(spot.messageId)}?tab=${echteSoort === 'boek' ? 'boeken' : 'muziek'}`); return }
    const params = new URLSearchParams({ titel: info?.titel ?? spot.titel, spot: spot.messageId, naam: spot.titel })
    if (info?.jaar) params.set('jaar', String(info.jaar))
    void navigeer(`/afspelen/${encodeURIComponent(nzb.id)}?${params}`)
  })
  const download = () => doe(async () => {
    const nzb = await nzbId(spot.messageId)
    await api.downloadStart(nzb, undefined, true)
    opslaan.current = true
    setId(nzb)
    if (nzb === id) await status.refetch()
  })

  return (
    <>
      {video && <Button size="sm" className="me-1" variant="success" disabled={bezig} title={vertaalTaal('auto.afspelen_e7ed44a7')} onClick={() => void afspelen()}>{vertaalTaal('auto.afspelen_31410439')}</Button>}
      {klaar && lijst.length > 1 ? (
        <BestandenMenu knop={knop} id={id} naam={spot.titel} lijst={lijst} melding={d.melding} />
      ) : klaar && (lijst.length === 1 || d.video) ? (
        <a className={`btn btn-sm btn-primary ${knop}`} href={lijst.length ? api.downloadBestandUrl(id, 0) : api.downloadStreamUrl(id)} download={lijst[0]?.naam ?? d.video ?? true} title={d.melding ?? 'Opslaan op deze computer'}>{vertaalTaal('auto.opslaan_414388eb')}</a>
      ) : (
        <Button size="sm" className={knop} variant={kaart ? "light" : "outline-primary"} disabled={bezig || loopt} title={d?.melding ?? 'Downloaden en op deze computer opslaan'} onClick={() => void download()}>
          {kaart && !loopt && <svg className="sa-icon kaart-icoon" aria-hidden="true"><use href="/icons/sprite.svg#download"></use></svg>}{kaart && !loopt && ' '}
          {loopt ? vertaalTaal('auto.fase_procent_627e8282', { fase: d!.fase, procent: d!.procent }) : d?.fase === 'fout' ? vertaalTaal('auto.ddl_mislukt_7e2457e8') : vertaalTaal('auto.ddl_72117d3b')}
        </Button>
      )}
    </>
  )
}

export default SpotDownloadKnoppen
