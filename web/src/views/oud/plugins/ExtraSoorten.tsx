/** Eigen soorten als rijen; de plugin bewaart ze als "Naam=/map; Naam=/map". */
export default function ExtraSoorten({ waarde, onChange }: { waarde: string; onChange: (waarde: string) => void }) {
  const rijen = waarde === '' ? [] : waarde.split(';').map(r => {
    const [naam, ...map] = r.split('=')
    return { naam: naam.replace(/^ /, ''), map: map.join('=') }
  })
  // Puntkomma en = scheiden de regels, dus die kunnen niet in een naam of map.
  const bewaar = (nieuw: typeof rijen) => onChange(nieuw.map(r => `${r.naam}=${r.map}`).join(';'))
  const wijzig = (nr: number, veld: 'naam' | 'map', tekst: string) =>
    bewaar(rijen.map((r, i) => (i === nr ? { ...r, [veld]: tekst.replace(/[;=]/g, '') } : r)))

  return <fieldset className="d-grid gap-2">
    <legend className="fs-6 fw-500">Extra soorten</legend>
    {rijen.map((r, nr) => <div key={nr} className="d-flex gap-2">
      <input className="form-control" aria-label="Naam van de soort" placeholder="Audio DTS" required value={r.naam} onChange={e => wijzig(nr, 'naam', e.target.value)} />
      <input className="form-control" aria-label="Map van de soort" placeholder="/mnt/media/audio/DTS" required pattern="/.*" value={r.map} onChange={e => wijzig(nr, 'map', e.target.value)} />
      <button className="btn btn-outline-danger" type="button" onClick={() => bewaar(rijen.filter((_, i) => i !== nr))}>Verwijder</button>
    </div>)}
    <div><button className="btn btn-sm btn-outline-primary" type="button" onClick={() => bewaar([...rijen, { naam: '', map: '' }])}>Soort toevoegen</button></div>
  </fieldset>
}
