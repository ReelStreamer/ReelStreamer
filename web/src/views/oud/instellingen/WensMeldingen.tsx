import { vertaalTaal } from '@/taal'
import { useRef, useState, type FormEvent } from 'react'
import { Alert, Button, Card, Form } from 'react-bootstrap'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { haal } from '@/api/client'

type Instellingen = { email: { aan: boolean; host: string; poort: number; gebruiker: string | null; afzender: string | null; geadresseerde: string | null; tls: boolean; sleutelIngesteld: boolean }; telegram: { aan: boolean; botTokenIngesteld: boolean; chatIdIngesteld: boolean } }
const url = '/api/instellingen/wensen-meldingen'

export default function WensMeldingen() {
  const cache = useQueryClient()
  const form = useRef<HTMLFormElement>(null)
  const q = useQuery({ queryKey: ['wens-meldingen-instellingen'], queryFn: () => haal<Instellingen>(url), retry: false })
  const [fout, zetFout] = useState('')
  const [bericht, zetBericht] = useState('')
  const opslaan = useMutation({ mutationFn: (body: unknown) => haal<void>(url, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }), onSuccess: async () => { form.current?.reset(); await cache.invalidateQueries({ queryKey: ['wens-meldingen-instellingen'] }); zetBericht(vertaalTaal('auto.instellingen_opgeslagen_0e0c21fc')); zetFout('') }, onError: (e: Error) => zetFout(e.message) })
  const testen = async (kanaal: 'email' | 'telegram') => { zetBericht(''); zetFout(''); try { const r = await haal<{ melding: string }>(`${url}/test`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kanaal }) }); zetBericht(r.melding) } catch (e) { zetFout((e as Error).message) } }
  if (q.isPending) return <p role="status">{vertaalTaal('auto.meldingsinstellingen_laden_65999558')}</p>
  if (q.isError) return <Alert variant="warning">{vertaalTaal('auto.meldingsinstellingen_laden_niet_alleen_beheerders_ku_23472f4a')}</Alert>
  const bron = q.data
  const submit = (e: FormEvent<HTMLFormElement>) => { e.preventDefault(); const f = new FormData(e.currentTarget); const v = (k: string) => String(f.get(k) ?? '').trim(); opslaan.mutate({ email: { aan: f.has('emailAan'), host: v('host'), poort: Number(v('poort') || 587), gebruiker: v('gebruiker') || null, afzender: v('afzender') || null, geadresseerde: v('geadresseerde') || null, tls: f.has('tls') }, telegram: { aan: f.has('telegramAan') }, smtpWachtwoord: v('smtpWachtwoord') || null, telegramBotToken: v('botToken') || null, telegramChatId: v('chatId') || null, wisSmtpWachtwoord: f.has('wisSmtp'), wisTelegramGegevens: f.has('wisTelegram') }) }
  return <form ref={form} onSubmit={submit} className="d-grid gap-3">
    <p>{vertaalTaal('auto.e_mail_en_telegram_staan_uit_totdat_je_ze_inschakelt_ca82b59d')}</p>
    {fout && <Alert variant="danger" role="alert">{fout}</Alert>}{bericht && <Alert variant="success" role="status">{bericht}</Alert>}
    <Card><Card.Body><Card.Title>{vertaalTaal('auto.e_mail_31bb94b0')}</Card.Title>
      <Form.Check name="emailAan" type="switch" label={vertaalTaal('auto.e_mailmeldingen_aan_45f19291')} defaultChecked={bron.email.aan} />
      <div className="row g-2 mt-1">{([['host', 'SMTP-host', bron.email.host], ['poort', 'Poort', String(bron.email.poort)], ['gebruiker', 'Gebruikersnaam', bron.email.gebruiker ?? ''], ['afzender', 'Afzender', bron.email.afzender ?? ''], ['geadresseerde', 'Ontvanger', bron.email.geadresseerde ?? '']] as const).map(([naam, label, waarde]) => <label className="col-md-6" key={naam}>{label}<input className="form-control" name={naam} defaultValue={waarde} /></label>)}</div>
      <Form.Check name="tls" type="switch" label={vertaalTaal('auto.tls_gebruiken_60c529de')} defaultChecked={bron.email.tls} />
      <label className="d-block mt-2">{vertaalTaal('auto.smtp_wachtwoord_a3e34f22')}<input className="form-control" name="smtpWachtwoord" type="password" autoComplete="new-password" placeholder={bron.email.sleutelIngesteld ? '******' : vertaalTaal('auto.optioneel_554954da')} /></label>
      {bron.email.sleutelIngesteld && <Form.Check name="wisSmtp" label={vertaalTaal('auto.smtp_wachtwoord_wissen_db85285f')} />}
      <Button className="mt-3" variant="outline-primary" type="button" onClick={() => void testen('email')}>{vertaalTaal('auto.test_e_mail_fbf09992')}</Button>
    </Card.Body></Card>
    <Card><Card.Body><Card.Title>{vertaalTaal('auto.telegram_888a3b76')}</Card.Title><Form.Check name="telegramAan" type="switch" label={vertaalTaal('auto.telegrammeldingen_aan_06027c03')} defaultChecked={bron.telegram.aan} />
      <label className="d-block mt-2">{vertaalTaal('auto.bot_token_ae002cfe')}<input className="form-control" name="botToken" type="password" autoComplete="new-password" placeholder={bron.telegram.botTokenIngesteld ? '******' : vertaalTaal('auto.bot_token_ae002cfe')} /></label>
      <label className="d-block mt-2">{vertaalTaal('auto.chat_id_9a03cb1f')}<input className="form-control" name="chatId" defaultValue="" placeholder={bron.telegram.chatIdIngesteld ? '******' : vertaalTaal('auto.chat_id_9a03cb1f')} /></label>
      {(bron.telegram.botTokenIngesteld || bron.telegram.chatIdIngesteld) && <Form.Check name="wisTelegram" label={vertaalTaal('auto.telegramgegevens_wissen_d7357d09')} />}
      <Button className="mt-3" variant="outline-primary" type="button" onClick={() => void testen('telegram')}>{vertaalTaal('auto.test_telegram_22023620')}</Button>
    </Card.Body></Card>
    <Button type="submit" disabled={opslaan.isPending}>{opslaan.isPending ? vertaalTaal('auto.opslaan_8a82bab7') : vertaalTaal('auto.meldingsinstellingen_opslaan_84255e00')}</Button>
  </form>
}
