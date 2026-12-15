// Poster met daaronder cijfer, controle-labels en genres.
import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { Badge, Button, Card } from 'react-bootstrap'
import { api } from '@/api/client'
import type { SpotVolledig } from '@/api/typen'
import { afspeelbaarMet } from '@/onderdelen/afspeelbaar'
import { useWeergave } from '@/views/spots/filterState/useWeergave'
import CompleetLabel from './CompleetLabel'
import { Icoon, soort } from './gedeeld'
import type { SpotActie } from './useSpotActie'
import type { SpotInfo } from './useSpotGegevens'

export default function PosterBlok({ id, f, info, actie }: { id: string; f: SpotVolledig; info: SpotInfo; actie?: SpotActie }) {
  const [geenBeeld, setGeenBeeld] = useState(false)
  const [extern, setExtern] = useState(false)
  const { knoppen } = useWeergave().detail
  const intern = f.afbeelding.length > 0
  const isBoek = soort(f) === 'Boeken' || afspeelbaarMet([], f.titel) === 'boek'
  const afspeelbaar = knoppen.afspelen && actie && (['Films', 'Series', 'Erotiek'].includes(soort(f)) || isBoek)
  // De server kiest: wat al lokaal staat, anders de poster van internet, anders de afbeelding uit de spot.
  const beeld = extern && f.afbeeldingUrl ? f.afbeeldingUrl : api.spotPosterUrl(id)
  const origineel = intern ? api.spotAfbeeldingUrl(id) : beeld
  const cijfer = info?.waardering != null ? info.waardering.toLocaleString('nl-NL', { maximumFractionDigits: 1 }) : null
  return (
    <Card className="detail-poster shadow-sm">
      <Card.Body className="p-0 position-relative">
        {!geenBeeld ? (
          <a href={origineel} target="_blank" rel="noopener noreferrer" title={vertaalTaal('auto.originele_afbeelding_openen_f045dfe7')}>
            <img src={beeld} alt={vertaalTaal('auto.afbeelding_titel_58fb277e', { titel: f.titel })} onError={() => setGeenBeeld(true)} />
          </a>
        ) : (
          <div className="detail-leeg" role="img" aria-label={vertaalTaal('auto.geen_afbeelding_c2e50411')}>{f.titel.charAt(0).toUpperCase()}</div>
        )}
        {afspeelbaar && !geenBeeld && (
          <button type="button" className="kaart-speelknop" disabled={actie.isPending} title={vertaalTaal('auto.afspelen_e7ed44a7')} aria-label={vertaalTaal('auto.titel_afspelen_de6d6bd9', { titel: f.titel })} onClick={() => actie.mutate('afspelen')}>
            ▶
          </button>
        )}
        {geenBeeld && !intern && f.afbeeldingUrl && !extern && <Button variant="link" size="sm" onClick={() => { setGeenBeeld(false); setExtern(true) }}>{vertaalTaal('auto.externe_afbeelding_tonen_72678b3b')}</Button>}
      </Card.Body>
      <Card.Footer className="sleepgreep d-flex flex-wrap gap-2 text-start" title={vertaalTaal('auto.sleep_om_de_poster_te_verplaatsen_d377e60a')}>
        {cijfer && <Badge bg="warning" text="dark" title={info?.stemmen != null ? vertaalTaal('auto.waarde1_stemmen_99b72417', { waarde1: info.stemmen.toLocaleString('nl-NL') }) : undefined}><Icoon naam="star" /> {cijfer}</Badge>}
        {f.geverifieerd && <Badge bg="success">{vertaalTaal('auto.geverifieerd_9a9fec80')}</Badge>}
        <CompleetLabel spotId={id} />
        {info?.genres.map((g) => <Badge key={g} bg="secondary">{g}</Badge>)}
      </Card.Footer>
    </Card>
  )
}
