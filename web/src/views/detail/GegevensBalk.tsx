// Spotter, grootte, datum en cijfers; rechts afspelen, downloaden en trailer.
import { useNavigate } from 'react-router'
import { Button, Card } from 'react-bootstrap'
import type { SpotVolledig } from '@/api/typen'
import { grootte } from '@/onderdelen/opmaak'
import { afspeelbaarMet } from '@/onderdelen/afspeelbaar'
import { BewaardeSter } from '@/onderdelen/BewaardeSter'
import TitelCijfers from '@/onderdelen/TitelCijfers'
import PluginActieKnoppen from '@/onderdelen/PluginActieKnoppen'
import { useSabIngebouwd } from '@/onderdelen/pluginActies'
import SpotDownloadKnoppen from '@/views/spots/SpotDownloadKnoppen'
import { waarschuw } from '@/views/spots/waarschuw'
import { useWeergave } from '@/views/spots/filterState/useWeergave'
import { datum, Icoon, soort } from './gedeeld'
import type { SpotActie } from './useSpotActie'
import type { SpotGegevens } from './useSpotGegevens'

type Props = { id: string; f: SpotVolledig; gegevens: SpotGegevens; actie: SpotActie; blokkeer: () => void }

export default function GegevensBalk({ id, f, gegevens: { info, reacties, cijfersTitel }, actie, blokkeer }: Props) {
  const navigeer = useNavigate()
  const { velden, knoppen } = useWeergave().detail
  const sab = useSabIngebouwd()
  const website = f.website && /^https?:\/\//i.test(f.website) ? f.website : null
  // Afspelen alleen bij video, net als in de lijst; boeken, muziek en apps alleen downloaden.
  const isBoek = soort(f) === 'Boeken' || afspeelbaarMet([], f.titel) === 'boek'
  const isVideo = ['Films', 'Series', 'Erotiek'].includes(soort(f)) && !isBoek
  const geenNzb = !f.nzb.length || actie.isPending
  return (
    <Card className="mb-3 shadow-sm">
      <Card.Body className="d-flex flex-wrap align-items-center gap-3 py-2">
        {velden.spotter && <span><Icoon naam="user" /> <span className="text-muted">Spotter</span>{' '}
          <Button variant="link" className="p-0 align-baseline" onClick={() => void navigeer(`/?q=${encodeURIComponent(f.poster)}`)}>{f.poster}</Button></span>}
        {velden.grootte && <span><Icoon naam="box" /> <span className="text-muted">Grootte</span> {grootte(f.grootte)}</span>}
        {velden.datum && <span><Icoon naam="calendar" /> <span className="text-muted">Datum</span> {datum(f.datum)}</span>}
        {velden.reacties && <span><Icoon naam="message-circle" /> <span className="text-muted">Reacties</span> {reacties.data?.length ?? '…'}</span>}
        {website && <a href={website} target="_blank" rel="noopener noreferrer">Website</a>}
        {cijfersTitel.data ? <TitelCijfers titel={cijfersTitel.data} velden={velden} />
          : velden.imdb && info?.imdbId && <a href={`https://www.imdb.com/title/${encodeURIComponent(info.imdbId)}/`} target="_blank" rel="noreferrer">IMDb</a>}
        {knoppen.blokkeer && f.spotterId && (
          <Button variant="outline-danger" size="sm" onClick={blokkeer}><Icoon naam="slash" /> Blokkeer spotter</Button>
        )}
        <div className="d-flex flex-wrap align-items-center gap-2 ms-auto">
          <BewaardeSter key={id} messageId={id} className="btn btn-sm btn-outline-secondary" />
          {knoppen.afspelen && isVideo && <Button variant="success" size="sm" disabled={geenNzb} onClick={() => actie.mutate('afspelen')}><Icoon naam="play" /> Afspelen</Button>}
          {knoppen.nzb && <Button variant="outline-primary" size="sm" disabled={geenNzb} onClick={() => actie.mutate('download')}><Icoon naam="download" /> NZB</Button>}
          {sab && <Button variant="primary" size="sm" disabled={geenNzb} onClick={() => actie.mutate('sab')}><Icoon naam="zap" /> SABnzbd</Button>}
          {f.nzb.length > 0 && <PluginActieKnoppen messageId={id} categorie={f.categorie} verborgen={knoppen.naarMedia ? [] : ['lokalemedia/naar-media']} />}
          {knoppen.ddl && f.nzb.length > 0 && <SpotDownloadKnoppen spot={{ messageId: id, titel: f.titel }} info={info ?? null} video={false} meld={(tekst) => waarschuw(f.titel, tekst)} />}
          {knoppen.trailer && info?.trailer && <Button variant="outline-danger" size="sm" href={info.trailer} target="_blank" rel="noopener noreferrer"><Icoon naam="video" /> Trailer</Button>}
        </div>
      </Card.Body>
    </Card>
  )
}
