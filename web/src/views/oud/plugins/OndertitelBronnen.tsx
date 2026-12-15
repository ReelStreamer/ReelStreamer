// Ondertitelbronnen: aan of uit, op volgorde van voorrang slepen en de verbinding testen.
import { vertaalTaal } from '@/taal'
import { useEffect, useRef, useState } from 'react'
import { Button, Form, ListGroup } from 'react-bootstrap'
import Sortable from 'sortablejs'

const NAMEN: Record<string, string> = { opensubtitles: 'OpenSubtitles', subdl: 'Subdl', subsource: 'SubSource', bazarr: 'Bazarr' }

/** De instelling is een tekst met de ingeschakelde bronnen, de eerste heeft voorrang. */
export function lees(waarde: string): { code: string; aan: boolean }[] {
  const aan = waarde.split(',').map(s => s.trim().toLowerCase()).filter((c, i, alle) => c in NAMEN && alle.indexOf(c) === i)
  return [...aan.map(code => ({ code, aan: true })), ...Object.keys(NAMEN).filter(c => !aan.includes(c)).map(code => ({ code, aan: false }))]
}

export function OndertitelBronnen({ waarde, onChange }: { waarde: string; onChange: (waarde: string) => void }) {
  const bronnen = lees(waarde)
  const lijst = useRef<HTMLDivElement>(null)
  const [uitslagen, setUitslagen] = useState<Record<string, { goed: boolean; tekst: string }>>({})
  const [bezig, setBezig] = useState('')
  const actueel = useRef({ bronnen, onChange })
  actueel.current = { bronnen, onChange }

  const bewaar = (nieuw: typeof bronnen) => actueel.current.onChange(nieuw.filter(b => b.aan).map(b => b.code).join(','))

  useEffect(() => {
    if (!lijst.current) return
    const sortable = Sortable.create(lijst.current, {
      handle: '.sleepgreep',
      animation: 150,
      onEnd: ({ item, from, oldIndex, newIndex }) => {
        if (oldIndex === undefined || newIndex === undefined || oldIndex === newIndex) return
        // Zet het element terug, zodat React zelf de volgorde regelt.
        from.removeChild(item)
        from.insertBefore(item, from.children[oldIndex] ?? null)
        const nieuw = [...actueel.current.bronnen]
        nieuw.splice(newIndex, 0, ...nieuw.splice(oldIndex, 1))
        bewaar(nieuw)
      },
    })
    return () => sortable.destroy()
  }, [])

  const test = async (code: string) => {
    setBezig(code)
    try {
      const antwoord = await fetch(`/api/plugin/ondertitels/test?bron=${code}`)
      const gegevens = (await antwoord.json().catch(() => null)) as { melding?: string } | null
      setUitslagen(u => ({ ...u, [code]: { goed: antwoord.ok, tekst: gegevens?.melding ?? (antwoord.status === 404 ? 'Werk eerst de plugin bij.' : `Mislukt (${antwoord.status}).`) } }))
    } catch {
      setUitslagen(u => ({ ...u, [code]: { goed: false, tekst: 'De plugin is niet bereikbaar.' } }))
    }
    setBezig('')
  }

  return <fieldset>
    <legend className="fs-6 fw-500">{vertaalTaal('auto.bronnen_bovenste_eerst_154ab403')}</legend>
    <ListGroup ref={lijst}>
      {bronnen.map(b => <ListGroup.Item key={b.code} className="d-flex flex-wrap align-items-center gap-2">
        <span className="sleepgreep" role="img" aria-label={vertaalTaal('auto.waarde1_verslepen_d789cf98', { waarde1: NAMEN[b.code] })} style={{ cursor: 'grab' }}>☰</span>
        <Form.Check type="switch" id={`bron-${b.code}`} label={NAMEN[b.code]} checked={b.aan} onChange={e => bewaar(bronnen.map(x => (x.code === b.code ? { ...x, aan: e.target.checked } : x)))} />
        <Button type="button" size="sm" variant="outline-primary" className="ms-auto" disabled={bezig !== ''} onClick={() => void test(b.code)}>{bezig === b.code ? vertaalTaal('auto.testen_090d7a84') : vertaalTaal('auto.test_verbinding_e8494879')}</Button>
        {uitslagen[b.code] && <span role="status" className={`w-100 small ${uitslagen[b.code].goed ? "text-success" : "text-danger"}`}>{uitslagen[b.code].tekst}</span>}
      </ListGroup.Item>)}
    </ListGroup>
    <Form.Text>{vertaalTaal('auto.er_wordt_om_de_beurt_gezocht_is_er_iets_gevonden_in__43d505d8')}</Form.Text>
  </fieldset>
}
