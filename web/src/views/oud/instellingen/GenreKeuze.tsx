// Genres van films, series en erotiek die je niet wilt zien.
import { SUBFILTERS, filterLabel } from '../../spots/filters'
import styles from './Instellingen.module.css'

const GROEPEN = [
  { titel: 'Films en series', genres: SUBFILTERS.beeld.filter(f => f.group === 'Genre') },
  { titel: 'Erotiek', genres: SUBFILTERS.erotiek.filter(f => f.group === 'Genre') },
]

export function GenreKeuze({ verborgen, wijzig }: { verborgen: string[]; wijzig: (verborgen: string[]) => void }) {
  return <>
    {GROEPEN.map(groep => <fieldset key={groep.titel} className={styles.velden}>
      <legend className="fs-6 fw-500">{groep.titel}</legend>
      <div className="d-flex flex-wrap column-gap-3">
        {groep.genres.map(genre => <label key={genre.id}><span className="form-check form-switch d-inline-block mb-0 me-2 align-middle">
          <input role="switch" className="form-check-input" type="checkbox" checked={!verborgen.includes(genre.id)} onChange={e => wijzig(e.target.checked ? verborgen.filter(v => v !== genre.id) : [...verborgen, genre.id])} />
        </span> {filterLabel(genre)}</label>)}
      </div>
    </fieldset>)}
  </>
}
