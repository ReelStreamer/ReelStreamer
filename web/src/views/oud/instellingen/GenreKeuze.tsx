// Genres van films, series en erotiek die je niet wilt zien.
import { SUBFILTERS, filterLabel } from '../../spots/filters'
import { AanUit, AllesAanUit, DRIE_KOLOMMEN } from './Schakelaars'
import styles from './Instellingen.module.css'

const GROEPEN = [
  { titel: 'Films en series', genres: SUBFILTERS.beeld.filter(f => f.group === 'Genre') },
  { titel: 'Erotiek', genres: SUBFILTERS.erotiek.filter(f => f.group === 'Genre') },
]

export function GenreKeuze({ verborgen, wijzig }: { verborgen: string[]; wijzig: (verborgen: string[]) => void }) {
  return <>
    {GROEPEN.map(groep => <fieldset key={groep.titel} className={styles.velden}>
      <legend className="fs-6 fw-500">{groep.titel} <AllesAanUit sleutels={groep.genres.map(g => g.id)} verborgen={verborgen} wijzig={wijzig} /></legend>
      <div style={DRIE_KOLOMMEN}>
        {groep.genres.map(genre => <AanUit key={genre.id} sleutel={genre.id} naam={filterLabel(genre)} verborgen={verborgen} wijzig={wijzig} />)}
      </div>
    </fieldset>)}
  </>
}
