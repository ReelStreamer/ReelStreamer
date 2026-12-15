import { vertaalTaal } from '@/taal'
import { type FormEvent, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Form, InputGroup, Table } from 'react-bootstrap'
import ComponentCard from '@/components/ComponentCard'
import { haal } from '@/api/client'
import { useAanmelding } from '@/onderdelen/aanmelding'
import { resterend, type Sleutel } from './dagen'

type Nieuw = { id: string; naam: string; sleutel: string }
const json = { 'Content-Type': 'application/json', Accept: 'application/json' }

// Sleutels waarmee plugins en eigen programma's de server bevragen, in plaats van naam en wachtwoord.
export default function ApiSleutels() {
  const aanmelding = useAanmelding().data
  const [naam, setNaam] = useState('')
  const [dagen, setDagen] = useState('90')
  const klant = useQueryClient()
  const ververs = () => klant.invalidateQueries({ queryKey: ['api-sleutels'] })
  const lijst = useQuery({ queryKey: ['api-sleutels'], queryFn: () => haal<Sleutel[]>('/api/sleutels'), enabled: Boolean(aanmelding?.accountsAan), retry: false })
  const maak = useMutation({
    mutationFn: () => haal<Nieuw>('/api/sleutels', { method: 'POST', headers: json, body: JSON.stringify({ naam, dagen: Number(dagen) }) }),
    onSuccess: () => { setNaam(''); vernieuw.reset(); void ververs() },
  })
  const vernieuw = useMutation({
    mutationFn: (id: string) => haal<Nieuw>(`/api/sleutels/${id}/vernieuw`, { method: 'POST', headers: json }),
    onSuccess: () => { maak.reset(); void ververs() },
  })
  const trekIn = useMutation({ mutationFn: (id: string) => haal<void>(`/api/sleutels/${id}`, { method: 'DELETE' }), onSuccess: ververs })
  const nieuw = vernieuw.data ?? maak.data
  const fout = maak.error ?? vernieuw.error ?? trekIn.error ?? lijst.error

  return (
    <ComponentCard title={<h2>{vertaalTaal('auto.api_sleutels_4c3fcf0d')}</h2>} toolbox zonderSluiten>
        <div className="panel-content">
          {aanmelding && !aanmelding.accountsAan ? <Alert variant="info" className="mb-0">{vertaalTaal('auto.accounts_staan_uit_dus_sleutels_zijn_niet_nodig_9eea644b')}</Alert> : <>
            <p className="text-muted">{vertaalTaal('auto.genereer_een_sleutel_voor_de_plugins_in_jellyfin_of__efb920cd')}</p>
            <Form onSubmit={(e: FormEvent) => { e.preventDefault(); maak.mutate() }}>
              <InputGroup className="mb-3">
                <Form.Control aria-label={vertaalTaal('auto.naam_van_de_sleutel_921576dc')} placeholder={vertaalTaal('auto.waarvoor_bijvoorbeeld_jellyfin_woonkamer_9a72c036')} maxLength={80} value={naam} onChange={(e) => setNaam(e.target.value)} />
                <Form.Select aria-label={vertaalTaal('auto.geldig_6fadd8fd')} style={{ maxWidth: '12rem' }} value={dagen} onChange={(e) => setDagen(e.target.value)}>
                  <option value="30">{vertaalTaal('auto.30_dagen_553697a9')}</option>
                  <option value="90">{vertaalTaal('auto.90_dagen_6a16134f')}</option>
                  <option value="365">{vertaalTaal('auto.1_jaar_a0b6b156')}</option>
                  <option value="0">{vertaalTaal('auto.onbeperkt_769f34c7')}</option>
                </Form.Select>
                <Button type="submit" disabled={maak.isPending}>{vertaalTaal('auto.sleutel_maken_0f9aba31')}</Button>
              </InputGroup>
            </Form>
            {fout && <Alert variant="danger">{fout.message}</Alert>}
            {nieuw && <Alert variant="success">
              <div>{vertaalTaal('auto.kopieer_de_sleutel_van_b20119ca')}{nieuw.naam}{vertaalTaal('auto.nu_hij_is_hierna_niet_meer_te_zien_23087522')}</div>
              <Form.Control readOnly aria-label={vertaalTaal('auto.nieuwe_sleutel_50065ed4')} className="mt-2" value={nieuw.sleutel ?? ''} onFocus={(e) => e.target.select()} />
            </Alert>}
            {lijst.data && (!lijst.data.length ? <p className="mb-0">{vertaalTaal('auto.je_hebt_nog_geen_sleutels_e019345b')}</p> : <Table responsive hover className="align-middle mb-0">
              <thead><tr><th>{vertaalTaal('auto.naam_17c26a8a')}</th><th>{vertaalTaal('auto.sleutel_9001368d')}</th><th>{vertaalTaal('auto.dagen_over_da5f65fe')}</th><th><span className="visually-hidden">{vertaalTaal('auto.acties_1d68bc7e')}</span></th></tr></thead>
              <tbody>{lijst.data.map((s) => <tr key={s.id}>
                <td>{s.naam}<div className="small text-muted">{vertaalTaal('auto.sinds_bf2b8068')} {new Date(s.aangemaakt).toLocaleDateString('nl-NL')}</div></td>
                <td><code>{s.einde ? vertaalTaal('auto.einde_4d5ec1ec', { einde: s.einde }) : '••••'}</code></td>
                <td>{resterend(s) === 'Verlopen' ? <Badge bg="danger">{vertaalTaal('auto.verlopen_961372b2')}</Badge> : resterend(s)}</td>
                <td className="text-end text-nowrap">
                  <Button size="sm" variant="outline-primary" className="me-2" disabled={vernieuw.isPending}
                    onClick={() => { if (window.confirm(vertaalTaal('auto.naam_vernieuwen_de_oude_sleutel_werkt_dan_meteen_nie_68b10fae', { naam: s.naam }))) vernieuw.mutate(s.id) }}>{vertaalTaal('auto.vernieuwen_3dc7c189')}</Button>
                  <Button size="sm" variant="outline-danger" disabled={trekIn.isPending}
                    onClick={() => { if (window.confirm(vertaalTaal('auto.naam_intrekken_7ee94b6c', { naam: s.naam }))) trekIn.mutate(s.id) }}>{vertaalTaal('auto.intrekken_3745014e')}</Button>
                </td>
              </tr>)}</tbody>
            </Table>)}
          </>}
        </div>
    </ComponentCard>
  )
}
