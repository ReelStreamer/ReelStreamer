import { vertaalTaal } from '@/taal'
import Tip from '../Tip'
import { useMutation } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { api, ApiFout } from '../../../../api/client'
import { type ControleInstellingen } from '../../../../api/typen'
import styles from '../Instellingen.module.css'
import Paneel from '@/ui/Paneel'

export function ControleFormulier({ bron, bijwerken }: { bron: ControleInstellingen; bijwerken: (waarden: ControleInstellingen) => void }) {
  const [aan, zetAan] = useState(bron.aan)
  const [uur, zetUur] = useState(String(bron.uur))
  const [dagen, zetDagen] = useState(String(bron.dagen))
  const [dagControles, zetDagControles] = useState(String(bron.dagGelijktijdigeControles))
  const [nachtControles, zetNachtControles] = useState(String(bron.nachtGelijktijdigeControles))
  const [fouten, zetFouten] = useState<Record<string, string>>({})
  const [melding, zetMelding] = useState('')
  const opslaan = useMutation({
    mutationFn: api.controleInstellingenOpslaan,
    onSuccess: (_data, waarden) => { bijwerken(waarden); zetUur(String(waarden.uur)); zetDagen(String(waarden.dagen)); zetDagControles(String(waarden.dagGelijktijdigeControles)); zetNachtControles(String(waarden.nachtGelijktijdigeControles)); zetMelding(vertaalTaal('auto.opgeslagen_b79010e2')); zetFouten({}) },
    onError: error => { if (error instanceof ApiFout && error.fouten) zetFouten(error.fouten); else zetFouten({ algemeen: error instanceof Error ? error.message : 'Instellingen opslaan mislukt.' }) },
  })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    const nieuweFouten: Record<string, string> = {}
    const uurNummer = Number(uur), dagenNummer = Number(dagen), dagNummer = Number(dagControles), nachtNummer = Number(nachtControles)
    if (!Number.isInteger(uurNummer) || uurNummer < 0 || uurNummer > 23) nieuweFouten.uur = 'Kies een uur van 0 tot 23.'
    if (!Number.isInteger(dagenNummer) || dagenNummer < 1 || dagenNummer > 365) nieuweFouten.dagen = 'Kies een interval van 1 tot 365 dagen.'
    if (!Number.isInteger(dagNummer) || dagNummer < 1 || dagNummer > 16) nieuweFouten.dagGelijktijdigeControles = 'Kies 1 tot 16 controles.'
    if (!Number.isInteger(nachtNummer) || nachtNummer < 1 || nachtNummer > 16) nieuweFouten.nachtGelijktijdigeControles = 'Kies 1 tot 16 controles.'
    zetFouten(nieuweFouten); zetMelding('')
    if (!Object.keys(nieuweFouten).length) opslaan.mutate({ aan, uur: uurNummer, dagen: dagenNummer, dagGelijktijdigeControles: dagNummer, nachtGelijktijdigeControles: nachtNummer })
  }
  return <Paneel titel="Usenet-beschikbaarheid controleren"><form className={styles.formulier} noValidate onSubmit={submit}>
    <h3 className="visually-hidden">{vertaalTaal('auto.usenet_beschikbaarheid_controleren_a758fb06')}</h3>
    <p>{vertaalTaal('auto.de_server_controleert_een_steekproef_van_2_20_200_st_87b81ee8')}</p>
    <label><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle"><input role="switch" className="form-check-input" type="checkbox" checked={aan} onChange={e => zetAan(e.target.checked)} /></span> {vertaalTaal('auto.nachtelijke_controle_inschakelen_890c635c')}<Tip bij="controle-aan" /></label>
    <label className="form-label" htmlFor="controle-uur">{vertaalTaal('auto.uur_0_23_78418560')}<Tip bij="controle-uur" /></label>
    <div className="input-group"><input className="form-control" id="controle-uur" type="number" min="0" max="23" step="1" value={uur} aria-invalid={Boolean(fouten.uur)} onChange={e => zetUur(e.target.value)} /><span className="input-group-text">{vertaalTaal('auto.uur_4e9633f7')}</span></div>
    {fouten.uur && <p role="alert">{fouten.uur}</p>}
    <label className="form-label" htmlFor="controle-dagen">{vertaalTaal('auto.elke_hoeveel_dagen_1_365_5984999c')}<Tip bij="controle-dagen" /></label>
    <div className="input-group"><input className="form-control" id="controle-dagen" type="number" min="1" max="365" step="1" value={dagen} aria-invalid={Boolean(fouten.dagen)} onChange={e => zetDagen(e.target.value)} /><span className="input-group-text">{vertaalTaal('auto.dagen_06c5e7d4')}</span></div>
    {fouten.dagen && <p role="alert">{fouten.dagen}</p>}
    <label className="form-label" htmlFor="controle-dag">{vertaalTaal('auto.gelijktijdige_controles_overdag_1_16_0855423a')}</label>
    <input className="form-control" id="controle-dag" type="number" min="1" max="16" step="1" value={dagControles} aria-invalid={Boolean(fouten.dagGelijktijdigeControles)} onChange={e => zetDagControles(e.target.value)} />
    {fouten.dagGelijktijdigeControles && <p role="alert">{fouten.dagGelijktijdigeControles}</p>}
    <label className="form-label" htmlFor="controle-nacht">{vertaalTaal('auto.gelijktijdige_controles_s_nachts_01_00_07_00_1_16_7d1a81ce')}</label>
    <input className="form-control" id="controle-nacht" type="number" min="1" max="16" step="1" value={nachtControles} aria-invalid={Boolean(fouten.nachtGelijktijdigeControles)} onChange={e => zetNachtControles(e.target.value)} />
    {fouten.nachtGelijktijdigeControles && <p role="alert">{fouten.nachtGelijktijdigeControles}</p>}
    {fouten.algemeen && <p role="alert">{fouten.algemeen}</p>}
    {melding && <p role="status">{melding}</p>}
    <button className="btn btn-primary" type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.opslaan_414388eb')}</button>
  </form></Paneel>
}
