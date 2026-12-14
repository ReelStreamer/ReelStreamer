import { Form } from 'react-bootstrap'
import Paneel from '@/ui/Paneel'
import { useWeergave } from '@/views/spots/filterState/useWeergave'
import { DETAIL_KNOPPEN, DETAIL_VELDEN, schrijfWeergave } from '@/views/spots/filterState/weergaveInstellingen'

export default function DetailFormulier() {
  const weergave = useWeergave()
  const { detail } = weergave

  return (
    <Paneel titel="Detailweergave">
      <Form.Group controlId="detail-opening" className="mb-3">
        <Form.Label>Open een spot als</Form.Label>
        <Form.Select value={detail.opening} onChange={(e) => schrijfWeergave({
          ...weergave,
          detail: { ...detail, opening: e.target.value === 'modal' ? 'modal' : 'pagina' },
        })}>
          <option value="pagina">Pagina</option>
          <option value="modal">Pop-up</option>
        </Form.Select>
      </Form.Group>
      {detail.opening === 'modal' && (
        <Form.Group controlId="detail-achtergrond" className="mb-3">
          <Form.Label>Doorzichtigheid zwarte achtergrond</Form.Label>{' '}
          <output htmlFor="detail-achtergrond">{detail.achtergrondDoorzichtigheid}%</output>
          <Form.Range min={0} max={100} value={detail.achtergrondDoorzichtigheid} onChange={(e) => schrijfWeergave({
            ...weergave,
            detail: { ...detail, achtergrondDoorzichtigheid: Number(e.target.value) },
          })} />
        </Form.Group>
      )}
      <fieldset className="mb-3">
        <legend className="fs-6">Tonen bij de spot</legend>
        {Object.keys(DETAIL_VELDEN).map((naam) => {
          const veld = naam as keyof typeof DETAIL_VELDEN
          return <Form.Check key={veld} id={`detail-${veld}`} type="switch" label={DETAIL_VELDEN[veld]} checked={detail.velden[veld]}
            onChange={(e) => schrijfWeergave({ ...weergave, detail: { ...detail, velden: { ...detail.velden, [veld]: e.target.checked } } })} />
        })}
      </fieldset>
      <fieldset className="mb-3">
        <legend className="fs-6">Knoppen bij de spot</legend>
        {Object.keys(DETAIL_KNOPPEN).map((naam) => {
          const knop = naam as keyof typeof DETAIL_KNOPPEN
          return <Form.Check key={knop} id={`detail-knop-${knop}`} type="switch" label={DETAIL_KNOPPEN[knop]} checked={detail.knoppen[knop]}
            onChange={(e) => schrijfWeergave({ ...weergave, detail: { ...detail, knoppen: { ...detail.knoppen, [knop]: e.target.checked } } })} />
        })}
      </fieldset>
      <Form.Check id="detail-beschikbaarheid" type="switch" label="Usenet-beschikbaarheid tonen" checked={weergave.toonBeschikbaarheid === true}
        onChange={(e) => schrijfWeergave({ ...weergave, toonBeschikbaarheid: e.target.checked })} />
      <p className="mt-3 mb-0">Wijzigingen worden op dit apparaat meteen bewaard.</p>
    </Paneel>
  )
}
