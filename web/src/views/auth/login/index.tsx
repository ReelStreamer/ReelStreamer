import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router'
import PageMeta from '@/components/PageMeta.tsx'
import { aanmelden, naarStart, useAanmelding } from '@/onderdelen/aanmelding'
import AanmeldKaart, { Veld } from '../AanmeldKaart'

const Login = () => {
  const [naam, setNaam] = useState('')
  const [wachtwoord, setWachtwoord] = useState('')
  const status = useAanmelding()
  const actie = useMutation({ mutationFn: () => aanmelden(naam.trim(), wachtwoord), onSuccess: () => naarStart() })

  return (
    <>
      <PageMeta title={vertaalTaal('auto.aanmelden_b34e4452')} />
      <AanmeldKaart titel="Aanmelden" uitleg="Meld je aan bij ReelStreamer" knop="Aanmelden" bezig={actie.isPending} fout={actie.error?.message ?? ''} verstuur={() => actie.mutate()}>
        <Veld id="naam" label={vertaalTaal('auto.naam_17c26a8a')} autoComplete="username" required value={naam} onChange={setNaam} />
        <Veld id="wachtwoord" label={vertaalTaal('auto.wachtwoord_7b29042f')} type="password" autoComplete="current-password" required value={wachtwoord} onChange={setWachtwoord} />
        {status.data?.accountsAan === false && <p>{vertaalTaal('auto.er_is_nog_geen_account_6785d048')} <Link to="/auth/register" className="text-white text-decoration-underline">{vertaalTaal('auto.maak_het_eerste_account_05b13923')}</Link></p>}
      </AanmeldKaart>
    </>
  )
}

export default Login
