// Poster met daaronder cijfer, controle-labels en genres.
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
          <a href={origineel} target="_blank" rel="noopener noreferrer" title="Originele afbeelding openen">
            <img src={beeld} alt={`Afbeelding: ${f.titel}`} onError={() => setGeenBeeld(true)} />
          </a>
        ) : (
          <div className="detail-leeg" role="img" aria-label="Geen afbeelding">{f.titel.charAt(0).toUpperCase()}</div>
        )}
        {afspeelbaar && !geenBeeld && (
          <button type="button" className="kaart-speelknop" disabled={actie.isPending} title="Afspelen" aria-label={`${f.titel} afspelen`} onClick={() => actie.mutate('afspelen')}>
            ▶
          </button>
        )}
        {geenBeeld && !intern && f.afbeeldingUrl && !extern && <Button variant="link" size="sm" onClick={() => { setGeenBeeld(false); setExtern(true) }}>Externe afbeelding tonen</Button>}
      </Card.Body>
      <Card.Footer className="sleepgreep d-flex flex-wrap gap-2 text-start" title="Sleep om de poster te verplaatsen">
        {cijfer && <Badge bg="warning" text="dark" title={info?.stemmen != null ? `${info.stemmen.toLocaleString('nl-NL')} stemmen` : undefined}><Icoon naam="star" /> {cijfer}</Badge>}
        {f.geverifieerd && <Badge bg="success">Geverifieerd</Badge>}
        <CompleetLabel spotId={id} />
        {info?.genres.map((g) => <Badge key={g} bg="secondary">{g}</Badge>)}
      </Card.Footer>
    </Card>
  )
}
