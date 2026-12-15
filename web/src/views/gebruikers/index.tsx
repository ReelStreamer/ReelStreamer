// Gebruikersbeheer voor de beheerder, en je eigen wachtwoord wijzigen.
import { vertaalTaal } from '@/taal'
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Alert, Badge, Button, Col, Form, Modal, Row, Table } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import ComponentCard from '@/components/ComponentCard'
import { useAanmelding, naarStart } from '@/onderdelen/aanmelding'

type Gebruiker = { id: number; naam: string; rol: string }
const MINIMUM = 10

async function vraag<T>(url: string, method = 'GET', body?: unknown): Promise<T> {
  const r = await fetch(url, { method, headers: body ? { 'Content-Type': 'application/json' } : undefined, body: body ? JSON.stringify(body) : undefined })
  if (!r.ok) {
    const fout = (await r.json().catch(() => null)) as { melding?: string } | null
    throw new Error(fout?.melding ?? `De server antwoordde met ${r.status}.`)
  }
  return (r.status === 204 ? undefined : await r.json()) as T
}

const Rol = ({ waarde, zet, id }: { waarde: string; zet: (rol: string) => void; id: string }) => (
  <Form.Select id={id} value={waarde} onChange={(e) => zet(e.target.value)}>
    <option value="gebruiker">{vertaalTaal('auto.gebruiker_kijken_en_downloaden_f7e91ee7')}</option>
    <option value="beheerder">{vertaalTaal('auto.beheerder_alles_ook_instellingen_87f3d23b')}</option>
  </Form.Select>
)

const Gebruikers = () => {
  const aanmelding = useAanmelding()
  const a = aanmelding.data
  const beheerder = Boolean(a?.accountsAan && a.rol === 'beheerder')
  return (
    <div className="content-wrapper">
      <PageMeta title={vertaalTaal('auto.gebruikers_587d9e40')} />
      <h1 className="subheader-title mb-3">{vertaalTaal('auto.gebruikers_587d9e40')}</h1>
      {a && !a.accountsAan && (
        <Alert variant="info">
          {vertaalTaal('auto.accounts_staan_uit_iedereen_die_de_server_kan_bereik_feba8fe6')} <Link to="/auth/register">{vertaalTaal('auto.maak_het_eerste_account_05b13923')}</Link> {vertaalTaal('auto.dat_wordt_beheerder_daarna_kun_je_hier_gebruikers_to_69863d02')}
        </Alert>
      )}
      {a?.accountsAan && (
        <Row className="g-3">
          {beheerder && <Col xl={8}><Lijst ik={a.naam} /></Col>}
          <Col xl={4}>
            {beheerder && <Nieuw />}
            <EigenWachtwoord />
          </Col>
        </Row>
      )}
    </div>
  )
}

const Lijst = ({ ik }: { ik: string | null }) => {
  const cache = useQueryClient()
  const lijst = useQuery({ queryKey: ['gebruikers'], queryFn: () => vraag<Gebruiker[]>('/api/gebruikers'), retry: false })
  const [wijzig, setWijzig] = useState<Gebruiker | null>(null)
  const [wis, setWis] = useState<Gebruiker | null>(null)
  const [wachtwoord, setWachtwoord] = useState('')

  const klaar = async (zelf: boolean) => {
    if (zelf) return naarStart()
    await cache.invalidateQueries({ queryKey: ['gebruikers'] })
    setWijzig(null)
    setWis(null)
    setWachtwoord('')
  }
  const opslaan = useMutation({
    mutationFn: (g: Gebruiker) => vraag(`/api/gebruikers/${g.id}`, 'PUT', { naam: g.naam.trim(), rol: g.rol, wachtwoord: wachtwoord || null }),
    onSuccess: (_d, g) => klaar(lijst.data?.find((x) => x.id === g.id)?.naam === ik),
  })
  const verwijder = useMutation({
    mutationFn: (g: Gebruiker) => vraag(`/api/gebruikers/${g.id}`, 'DELETE'),
    onSuccess: (_d, g) => klaar(g.naam === ik),
  })

  return (
    <ComponentCard title={<h2>{vertaalTaal('auto.accounts_3167e71d')} <span className="fw-300"><i>{lijst.data?.length ?? '…'}</i></span></h2>} toolbox zonderSluiten>
      <div className="panel-content">
        {lijst.isError && <Alert variant="danger">{lijst.error.message}</Alert>}
        <Table hover responsive className="align-middle mb-0">
          <thead><tr><th>{vertaalTaal('auto.naam_17c26a8a')}</th><th>{vertaalTaal('auto.rol_8f9890e6')}</th><th><span className="visually-hidden">{vertaalTaal('auto.acties_1d68bc7e')}</span></th></tr></thead>
          <tbody>
            {lijst.data?.map((g) => (
              <tr key={g.id}>
                <td>{g.naam}{g.naam === ik && <span className="text-muted"> {vertaalTaal('auto.jij_5547360b')}</span>}</td>
                <td><Badge bg={g.rol === 'beheerder' ? "primary" : "secondary"}>{g.rol}</Badge></td>
                <td className="text-end text-nowrap">
                  <Button size="sm" variant="outline-primary" className="me-1" onClick={() => { opslaan.reset(); setWachtwoord(''); setWijzig(g) }}>{vertaalTaal('auto.wijzigen_994eb856')}</Button>
                  <Button size="sm" variant="outline-danger" onClick={() => { verwijder.reset(); setWis(g) }}>{vertaalTaal('auto.verwijderen_f69c8424')}</Button>
                </td>
              </tr>
            ))}
          </tbody>
        </Table>
      </div>

      <Modal show={wijzig !== null} onHide={() => setWijzig(null)} centered>
        {wijzig && (
          <Form onSubmit={(e) => { e.preventDefault(); opslaan.mutate(wijzig) }}>
            <Modal.Header closeButton><Modal.Title>{vertaalTaal('auto.gebruiker_wijzigen_38d84a3a')}</Modal.Title></Modal.Header>
            <Modal.Body>
              <Form.Label htmlFor="wijzig-naam">{vertaalTaal('auto.naam_17c26a8a')}</Form.Label>
              <Form.Control id="wijzig-naam" className="mb-3" required value={wijzig.naam} onChange={(e) => setWijzig({ ...wijzig, naam: e.target.value })} />
              <Form.Label htmlFor="wijzig-rol">{vertaalTaal('auto.rol_8f9890e6')}</Form.Label>
              <div className="mb-3"><Rol id="wijzig-rol" waarde={wijzig.rol} zet={(rol) => setWijzig({ ...wijzig, rol })} /></div>
              <Form.Label htmlFor="wijzig-wachtwoord">{vertaalTaal('auto.nieuw_wachtwoord_c2687a73')}</Form.Label>
              <Form.Control id="wijzig-wachtwoord" type="password" autoComplete="new-password" minLength={MINIMUM} value={wachtwoord} onChange={(e) => setWachtwoord(e.target.value)} />
              <Form.Text>{vertaalTaal('auto.leeg_laten_niet_wijzigen_d0d21bca')}</Form.Text>
              {opslaan.isError && <Alert variant="danger" className="mt-3 mb-0">{opslaan.error.message}</Alert>}
            </Modal.Body>
            <Modal.Footer>
              <Button variant="secondary" onClick={() => setWijzig(null)}>{vertaalTaal('auto.annuleren_35de0a19')}</Button>
              <Button type="submit" disabled={opslaan.isPending}>{vertaalTaal('auto.opslaan_414388eb')}</Button>
            </Modal.Footer>
          </Form>
        )}
      </Modal>

      <Modal show={wis !== null} onHide={() => setWis(null)} centered>
        <Modal.Header closeButton><Modal.Title>{vertaalTaal('auto.gebruiker_verwijderen_cd9d34e8')}</Modal.Title></Modal.Header>
        <Modal.Body>
          <p className="mb-0">{vertaalTaal('auto.het_account_5bd80d7d')} <strong>{wis?.naam}</strong> {vertaalTaal('auto.verwijderen_dit_kan_niet_ongedaan_worden_gemaakt_f7117fa2')}</p>
          {verwijder.isError && <Alert variant="danger" className="mt-3 mb-0">{verwijder.error.message}</Alert>}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setWis(null)}>{vertaalTaal('auto.annuleren_35de0a19')}</Button>
          <Button variant="danger" disabled={verwijder.isPending} onClick={() => wis && verwijder.mutate(wis)}>{vertaalTaal('auto.verwijderen_f69c8424')}</Button>
        </Modal.Footer>
      </Modal>
    </ComponentCard>
  )
}

const Nieuw = () => {
  const cache = useQueryClient()
  const leeg = { naam: '', wachtwoord: '', rol: 'gebruiker' }
  const [v, setV] = useState(leeg)
  const maak = useMutation({
    mutationFn: () => vraag<Gebruiker>('/api/gebruikers', 'POST', { ...v, naam: v.naam.trim() }),
    onSuccess: async () => { setV(leeg); await cache.invalidateQueries({ queryKey: ['gebruikers'] }) },
  })
  return (
    <ComponentCard title={<h2>{vertaalTaal('auto.gebruiker_toevoegen_c0f6928f')}</h2>} toolbox zonderSluiten>
      <Form className="panel-content" onSubmit={(e: FormEvent) => { e.preventDefault(); maak.mutate() }}>
        <Form.Label htmlFor="nieuw-naam">{vertaalTaal('auto.naam_17c26a8a')}</Form.Label>
        <Form.Control id="nieuw-naam" className="mb-3" required autoComplete="off" value={v.naam} onChange={(e) => setV({ ...v, naam: e.target.value })} />
        <Form.Label htmlFor="nieuw-wachtwoord">{vertaalTaal('auto.wachtwoord_minimaal_5b91630f')} {MINIMUM} {vertaalTaal('auto.tekens_462a0fbc')}</Form.Label>
        <Form.Control id="nieuw-wachtwoord" className="mb-3" type="password" required minLength={MINIMUM} autoComplete="new-password" value={v.wachtwoord} onChange={(e) => setV({ ...v, wachtwoord: e.target.value })} />
        <Form.Label htmlFor="nieuw-rol">{vertaalTaal('auto.rol_8f9890e6')}</Form.Label>
        <div className="mb-3"><Rol id="nieuw-rol" waarde={v.rol} zet={(rol) => setV({ ...v, rol })} /></div>
        {maak.isError && <Alert variant="danger">{maak.error.message}</Alert>}
        {maak.isSuccess && <Alert variant="success">{vertaalTaal('auto.gebruiker_a117d0b3')} {maak.data.naam} {vertaalTaal('auto.is_toegevoegd_503e3da4')}</Alert>}
        <Button type="submit" disabled={maak.isPending}>{vertaalTaal('auto.toevoegen_3ac669cb')}</Button>
      </Form>
    </ComponentCard>
  )
}

const EigenWachtwoord = () => {
  const [oud, setOud] = useState('')
  const [nieuw, setNieuw] = useState('')
  const wijzig = useMutation({
    mutationFn: () => vraag('/api/ik/wachtwoord', 'PUT', { oud, nieuw }),
    // De server meldt je na een wijziging af, dus meteen naar het aanmeldscherm.
    onSuccess: () => naarStart('/auth/login'),
  })
  return (
    <ComponentCard title={<h2>{vertaalTaal('auto.mijn_wachtwoord_26f7ba67')}</h2>} toolbox zonderSluiten>
      <Form className="panel-content" onSubmit={(e: FormEvent) => { e.preventDefault(); wijzig.mutate() }}>
        <Form.Label htmlFor="eigen-oud">{vertaalTaal('auto.huidig_wachtwoord_b61eb213')}</Form.Label>
        <Form.Control id="eigen-oud" className="mb-3" type="password" required autoComplete="current-password" value={oud} onChange={(e) => setOud(e.target.value)} />
        <Form.Label htmlFor="eigen-nieuw">{vertaalTaal('auto.nieuw_wachtwoord_c2687a73')}</Form.Label>
        <Form.Control id="eigen-nieuw" className="mb-3" type="password" required minLength={MINIMUM} autoComplete="new-password" value={nieuw} onChange={(e) => setNieuw(e.target.value)} />
        {wijzig.isError && <Alert variant="danger">{wijzig.error.message}</Alert>}
        <Form.Text className="d-block mb-3">{vertaalTaal('auto.daarna_meld_je_je_opnieuw_aan_288788a5')}</Form.Text>
        <Button type="submit" disabled={wijzig.isPending}>{vertaalTaal('auto.wachtwoord_wijzigen_4d99969e')}</Button>
      </Form>
    </ComponentCard>
  )
}

export default Gebruikers
