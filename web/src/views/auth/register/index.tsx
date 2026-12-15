// Alleen voor het eerste account (de beheerder). Daarna maakt de beheerder de andere gebruikers aan.
import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Link } from 'react-router'
import PageMeta from '@/components/PageMeta.tsx'
import { aanmelden, eersteAccount, naarStart, useAanmelding } from '@/onderdelen/aanmelding'
import AanmeldKaart, { Veld } from '../AanmeldKaart'

const Register = () => {
  const [naam, setNaam] = useState('')
  const [wachtwoord, setWachtwoord] = useState('')
  const [herhaal, setHerhaal] = useState('')
  const [code, setCode] = useState('')
  const status = useAanmelding()
  const actie = useMutation({
    mutationFn: async () => {
      if (wachtwoord.length < 10) throw new Error('Het wachtwoord moet minstens 10 tekens hebben.')
      if (wachtwoord !== herhaal) throw new Error('De twee wachtwoorden zijn niet gelijk.')
      await eersteAccount(naam.trim(), wachtwoord, code.trim() || undefined)
      await aanmelden(naam.trim(), wachtwoord)
    },
    onSuccess: () => naarStart(),
  })

  if (status.data?.accountsAan && !actie.isPending) {
    return <p className="text-center text-white">{vertaalTaal('auto.er_is_al_een_account_38d25f7a')} <Link to="/auth/login" className="text-white text-decoration-underline">{vertaalTaal('auto.meld_je_aan_75bcaaf8')}</Link>{vertaalTaal('auto.nieuwe_gebruikers_maakt_de_beheerder_113deec7')}</p>
  }
  return (
    <>
      <PageMeta title={vertaalTaal('auto.eerste_account_f942046c')} />
      <AanmeldKaart titel="Eerste account" uitleg="Dit wordt de beheerder. Daarna moet iedereen zich aanmelden." knop="Account maken" bezig={actie.isPending} fout={actie.error?.message ?? ''} verstuur={() => actie.mutate()}>
        <Veld id="naam" label={vertaalTaal('auto.naam_17c26a8a')} autoComplete="username" required value={naam} onChange={setNaam} />
        <Veld id="wachtwoord" label={vertaalTaal('auto.wachtwoord_7b29042f')} uitleg="Minstens 10 tekens" type="password" autoComplete="new-password" required value={wachtwoord} onChange={setWachtwoord} />
        <Veld id="herhaal" label={vertaalTaal('auto.wachtwoord_nog_eens_dc102ff8')} type="password" autoComplete="new-password" required value={herhaal} onChange={setHerhaal} />
        <Veld id="code" label={vertaalTaal('auto.instelcode_a415b2ad')} uitleg="Alleen nodig vanaf een andere computer; staat op de server in data/gebruikers-instelcode.txt" autoComplete="off" value={code} onChange={setCode} />
      </AanmeldKaart>
    </>
  )
}

export default Register
