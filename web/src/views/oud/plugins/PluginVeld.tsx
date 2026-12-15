import { vertaalTaal } from '@/taal'
import { type PluginInstelling } from '../../../api/typen'
import { Button, Form } from 'react-bootstrap'
import { TalenKeuze } from '@/onderdelen/TalenKeuze'

export function PluginVeld({ instelling, waarde, gewijzigd, geheimIngesteld, fout, onChange, onWissen, onStandaard }: {
  instelling: PluginInstelling
  waarde: unknown
  gewijzigd: boolean
  geheimIngesteld: boolean
  fout?: string
  onChange: (waarde: unknown) => void
  onWissen: () => void
  onStandaard: () => void
}) {
  const id = `plugin-${instelling.sleutel}`
  const foutId = `${id}-fout`
  const beschrijving = instelling.uitleg ? `${id}-uitleg` : undefined
  const ariaDescribedBy = [beschrijving, fout ? foutId : undefined].filter(Boolean).join(' ') || undefined
  const aria = { 'aria-invalid': Boolean(fout), 'aria-describedby': ariaDescribedBy }
  let veld
  if (instelling.sleutel === 'talen') {
    veld = <TalenKeuze id={id} waarde={String(waarde ?? '')} wijzig={onChange} />
  } else if (instelling.soort === 'aan') {
    veld = <Form.Check type="switch" id={id} checked={Boolean(waarde)} {...aria} onChange={e => onChange(e.target.checked)} />
  } else if (instelling.soort === 'keuze') {
    veld = <Form.Select id={id} value={String(waarde)} {...aria} onChange={e => onChange(e.target.value)}>
      {(instelling.keuzes ?? []).map(keuze => <option key={keuze} value={keuze}>{keuze}</option>)}
    </Form.Select>
  } else if (instelling.soort === 'geheim') {
    veld = <div className="input-group">
      <Form.Control id={id} type="password" autoComplete="new-password" placeholder={geheimIngesteld && !gewijzigd ? '******' : undefined} value={String(waarde ?? '')} {...aria} onChange={e => onChange(e.target.value)} />
      {geheimIngesteld && <Button variant="outline-danger" onClick={onWissen}>{vertaalTaal('auto.wissen_82491d2c')}</Button>}
    </div>
  } else {
    veld = <Form.Control id={id} type={instelling.soort === 'getal' ? "number" : "text"} value={String(waarde ?? '')}
      min={instelling.soort === 'getal' ? instelling.min ?? undefined : undefined}
      max={instelling.soort === 'getal' ? instelling.max ?? undefined : undefined}
      {...aria}
      onChange={e => onChange(instelling.soort === 'getal' ? e.target.value === '' ? '' : Number(e.target.value) : e.target.value)} />
  }

  return <div>
    <div className="d-flex justify-content-between align-items-baseline">
      <Form.Label htmlFor={id}>{instelling.label}</Form.Label>
      {instelling.standaard != null && <Button variant="link" size="sm" className="p-0" onClick={onStandaard}>{vertaalTaal('auto.standaard_b9900743')}</Button>}
    </div>
    {veld}
    {instelling.uitleg && <Form.Text id={beschrijving} className="d-block">{instelling.uitleg}</Form.Text>}
    {fout && <small id={foutId} className="d-block text-danger" role="alert">{fout}</small>}
  </div>
}
