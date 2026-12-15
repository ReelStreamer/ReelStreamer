import { vertaalTaal } from '@/taal'
import { Fragment, type CSSProperties } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Alert, Badge, Button, Card, Spinner } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'
import { schrijfWeergave } from '@/views/spots/filterState/weergaveInstellingen'
import FilterBalk from './FilterBalk'
import SpotKaart from './SpotKaart'
import { LokaalKaart } from './LokaalKaart'
import SpotTabel from './SpotTabel'
import Treffers from '../wensen/Treffers'
import { useSpotsPagina } from './useSpotsPagina'
import TorrentKaart from '../torznab-search/TorrentKaart'

const SpotsPagina = () => {
  const [adres] = useSearchParams()
  const {
    gekozen, q, perSerie, favorieteSpotters, weergave, setWeergave, subfilters, totaal, serieAantallen, bezig, fout,
    bewaard, sab, meer, autoLaden, zichtbaar, info, lokaal, torrents, torrentBezig, torrentMeldingen, leeg, onderkant, setPagina, wisselBewaard, wisselSpotter,
  } = useSpotsPagina(adres)

  return (
    <div className="content-wrapper">
      <PageMeta title={q ? vertaalTaal('auto.zoekresultaten_cc5c0129') : gekozen?.naam ?? 'Spots'} />
      <div className="d-flex align-items-baseline gap-3 mb-3">
        <h1 className="subheader-title mb-0">{q ? vertaalTaal('auto.zoekresultaten_cc5c0129') : gekozen?.naam ?? 'Alle spots'}</h1>
        {!bezig && <span className="text-muted">{(totaal + lokaal.aantal + torrents.length).toLocaleString('nl-NL')} {q ? vertaalTaal('auto.resultaten_ab3bf0d6') : perSerie ? vertaalTaal('auto.series_dcc341b0') : vertaalTaal('auto.spots_3062580a')}</span>}
        {gekozen?.naam === 'Series' && !perSerie && serieAantallen && <span className="text-muted">{serieAantallen.uniek.toLocaleString('nl-NL')} {vertaalTaal('auto.unieke_series_528149b8')} {serieAantallen.totaal.toLocaleString('nl-NL')} {vertaalTaal('auto.spots_3062580a')}</span>}
        {q && (
          <Badge bg="primary">
            {vertaalTaal('auto.zoeken_6182816d')} {q} <Link className="text-white ms-1" to={gekozen ? vertaalTaal('auto.categorie_waarde1_8e6dfa64', { waarde1: adres.get('categorie') }) : '/'} aria-label={vertaalTaal('auto.zoekterm_wissen_6bf4b545')}>✕</Link>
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
      {torrentMeldingen.map(melding => <Alert key={melding} variant="warning">{melding}</Alert>)}
      {!bezig && !torrentBezig && !fout && leeg && <Card body>{q ? vertaalTaal('auto.geen_resultaten_gevonden_f33c6cb9') : vertaalTaal('auto.geen_spots_gevonden_a4a6ac37')}</Card>}

      {weergave.indeling === 'lijst' ? (
        !leeg && <SpotTabel lokaal={lokaal} torrents={torrents} spots={zichtbaar} info={info} bewaard={bewaard} favorieteSpotters={favorieteSpotters} sab={sab} wisselBewaard={wisselBewaard} wisselSpotter={wisselSpotter} weergave={weergave} zetWeergave={(nieuw) => { schrijfWeergave(nieuw); setWeergave(nieuw) }} />
      ) : (
        <div className="spotwand" style={{ '--hoogte': '22rem' } as CSSProperties}>
          {zichtbaar.map((spot) => (
            <Fragment key={spot.messageId}>
            {lokaal.voor.get(spot.messageId)?.map((l) => <LokaalKaart key={l.soort + l.pad} bestand={l} />)}
            <SpotKaart velden={weergave.kaartvelden} verborgenKnoppen={weergave.verborgenKnoppen} spot={spot} info={info[spot.messageId] ?? null} bewaard={bewaard.has(spot.messageId)} favorieteSpotter={spot.spotterId !== null && favorieteSpotters.includes(spot.spotterId)} sab={sab} wisselBewaard={wisselBewaard} wisselSpotter={wisselSpotter} />
            </Fragment>
          ))}
          {lokaal.einde.map((l) => <LokaalKaart key={l.soort + l.pad} bestand={l} />)}
          {torrents.map(({ treffer, detail }) => <TorrentKaart key={detail} treffer={treffer} detail={detail} />)}
        </div>
      )}

      {/* onder het zoeken: wat er (nog) niet is op de wensenlijst zetten */}
      {q && !bezig && !torrentBezig && !meer && <Treffers stil kaarten={weergave.indeling !== 'lijst'} leeg={!fout && leeg} tekst={q} soort={adres.get('categorie') === 'beeld' ? "film" : adres.get('categorie') === 'series' ? "serie" : ''} />}

      <div className="text-center my-3" ref={onderkant}>
        {bezig && <Spinner animation="border" variant="primary" role="status" />}
        {torrentBezig && <Spinner animation="border" size="sm" role="status" aria-label={vertaalTaal('auto.torrents_zoeken_7ee1bf6a')} />}
        {meer && !autoLaden && <Button onClick={() => setPagina((p) => p + 1)}>{vertaalTaal('auto.meer_laden_aae9aa12')}</Button>}
      </div>
    </div>
  )
}

export default SpotsPagina
