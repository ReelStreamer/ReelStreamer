import { Fragment, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Badge, Button, Card, Spinner } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import { schrijfWeergave } from '@/views/spots/filterState/weergaveInstellingen'
import FilterBalk from './FilterBalk'
import SpotKaart from './SpotKaart'
import { LokaalKaart } from './LokaalKaart'
import SpotTabel from './SpotTabel'
import Treffers from '../wensen/Treffers'
import { useSpotsPagina } from './useSpotsPagina'

const SpotsPagina = () => {
  const [adres] = useSearchParams()
  const {
    gekozen, q, perSerie, favorieteSpotters, weergave, setWeergave, subfilters, totaal, serieAantallen, bezig, fout,
    bewaard, sab, meer, autoLaden, zichtbaar, info, lokaal, leeg, onderkant, setPagina, wisselBewaard, wisselSpotter,
  } = useSpotsPagina(adres)

  return (
    <div className="content-wrapper">
      <PageMeta title={gekozen?.naam ?? 'Spots'} />
      <div className="d-flex align-items-baseline gap-3 mb-3">
        <h1 className="subheader-title mb-0">{gekozen?.naam ?? 'Alle spots'}</h1>
        {!bezig && <span className="text-muted">{(totaal + lokaal.aantal).toLocaleString('nl-NL')} {perSerie ? 'series' : 'spots'}</span>}
        {gekozen?.naam === 'Series' && !perSerie && serieAantallen && <span className="text-muted">{serieAantallen.uniek.toLocaleString('nl-NL')} unieke series · {serieAantallen.totaal.toLocaleString('nl-NL')} spots</span>}
        {q && (
          <Badge bg="primary">
            Zoeken: {q} <Link className="text-white ms-1" to={gekozen ? `/?categorie=${adres.get('categorie')}` : '/'} aria-label="Zoekterm wissen">✕</Link>
          </Badge>
        )}
      </div>

      <FilterBalk
        subfilters={subfilters}
        favorieteSpotters={adres.get('favorieteSpotters') === 'true'}
        alleenSeries={adres.get('alleenSeries') === 'true'}
        indeling={weergave.indeling}
        zetIndeling={(indeling) => {
          const nieuw = { ...weergave, indeling }
          schrijfWeergave(nieuw)
          setWeergave(nieuw)
        }}
        gegroepeerd={weergave.gegroepeerd}
        zetGegroepeerd={(gegroepeerd) => {
          const nieuw = { ...weergave, gegroepeerd }
          schrijfWeergave(nieuw)
          setWeergave(nieuw)
        }}
      />

      {fout && <Card body className="text-danger">{fout}</Card>}
      {!bezig && !fout && leeg && <Card body>Geen spots gevonden.</Card>}

      {weergave.indeling === 'lijst' ? (
        !leeg && <SpotTabel lokaal={lokaal} spots={zichtbaar} info={info} bewaard={bewaard} favorieteSpotters={favorieteSpotters} sab={sab} wisselBewaard={wisselBewaard} wisselSpotter={wisselSpotter} weergave={weergave} zetWeergave={(nieuw) => { schrijfWeergave(nieuw); setWeergave(nieuw) }} />
      ) : (
        <div className="spotwand" style={{ '--hoogte': '22rem' } as CSSProperties}>
          {zichtbaar.map((spot) => (
            <Fragment key={spot.messageId}>
            {lokaal.voor.get(spot.messageId)?.map((l) => <LokaalKaart key={l.soort + l.pad} bestand={l} />)}
            <SpotKaart velden={weergave.kaartvelden} verborgenKnoppen={weergave.verborgenKnoppen} spot={spot} info={info[spot.messageId] ?? null} bewaard={bewaard.has(spot.messageId)} favorieteSpotter={spot.spotterId !== null && favorieteSpotters.includes(spot.spotterId)} sab={sab} wisselBewaard={wisselBewaard} wisselSpotter={wisselSpotter} />
            </Fragment>
          ))}
          {lokaal.einde.map((l) => <LokaalKaart key={l.soort + l.pad} bestand={l} />)}
        </div>
      )}

      {/* onder het zoeken: wat er (nog) niet is op de wensenlijst zetten */}
      {q && !bezig && !meer && <Treffers stil kaarten={weergave.indeling !== 'lijst'} leeg={!fout && zichtbaar.length === 0} tekst={q} soort={adres.get('categorie') === 'beeld' ? 'film' : adres.get('categorie') === 'series' ? 'serie' : ''} />}

      <div className="text-center my-3" ref={onderkant}>
        {bezig && <Spinner animation="border" variant="primary" role="status" />}
        {meer && !autoLaden && <Button onClick={() => setPagina((p) => p + 1)}>Meer laden</Button>}
      </div>
    </div>
  )
}

export default SpotsPagina
