import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import PageMeta from '@/components/PageMeta'
import { groepen, onderwerpen } from './onderwerpen'
import './documentatie.css'

const adres = (id: string) => '/documentatie' + (id === 'start' ? '' : '/' + id)
function Handleiding() {
  return (
    <div className="container py-4 handleiding" style={{ maxWidth: '52rem' }}>
      <PageMeta title="Handleiding ReelStreamer" />
      <div className="d-print-none mb-4 d-flex flex-wrap gap-3">
        <Link to="/documentatie">Terug naar documentatie</Link>
        <button className="btn btn-primary" onClick={() => window.print()}>
          Afdrukken of opslaan als pdf
        </button>
      </div>
      <h1>Handleiding ReelStreamer</h1>
      {groepen.map((groep) => (
        <section key={groep}>
          <h2 className="mt-4">{groep}</h2>
          {onderwerpen
            .filter((item) => item.groep === groep)
            .map((item) => (
              <article key={item.id} className="mt-4">
                <h3 className="h5">{item.titel}</h3>
                {item.tekst}
                {item.id === 'start' && (
                  <p>De schermafbeeldingen tonen voorbeelden. Gebruik voor adressen en limieten de gegevens van je eigen installatie.</p>
                )}
              </article>
            ))}
        </section>
      ))}
    </div>
  )
}

export default function Documentatie({ alles = false }: { alles?: boolean }) {
  const { onderwerp = 'start' } = useParams()
  const [zoek, zetZoek] = useState('')
  const pagina = onderwerpen.find((item) => item.id === onderwerp)
  if (alles) return <Handleiding />
  if (!pagina) return <Navigate to="/documentatie" replace />
  const term = zoek.trim().toLowerCase()
  const woorden = term.split(/\s+/)
  const resultaten = onderwerpen.filter((item) => {
    const bron = [item.groep, item.titel, item.trefwoorden].join(' ').toLowerCase()
    return woorden.every((woord) => bron.includes(woord))
  })
  return (
    <div className="w-100 p-3 p-md-4" style={{ minWidth: 0 }}>
      <PageMeta title={pagina.titel} />
      <div className="d-flex flex-wrap gap-2 justify-content-between align-items-center mb-3">
        <h1 className="h3 mb-0">Documentatie</h1>
        <Link className="btn btn-outline-primary" to="/documentatie/alles">
          Volledige handleiding en pdf
        </Link>
      </div>
      <div className="row g-3">
        <nav className="col-lg-4" aria-label="Onderwerpen">
          <input
            type="search"
            className="form-control mb-2"
            placeholder="Zoek in de handleiding…"
            aria-label="Zoek in de handleiding"
            value={zoek}
            onChange={(e) => zetZoek(e.target.value)}
          />
          {!resultaten.length && <p role="status">Geen onderwerp gevonden. Probeer een korter woord.</p>}
          <div className="doc-menu" key={term + pagina.groep}>
            {groepen.map((groep) => {
              const items = resultaten.filter((item) => item.groep === groep)
              return (
                items.length > 0 && (
                  <details className="card mb-1" key={groep} open={!!term || groep === pagina.groep}>
                    <summary className="p-2 fw-semibold">
                      {groep} ({items.length})
                    </summary>
                    <div className="list-group list-group-flush">
                      {items.map((item) => (
                        <Link
                          key={item.id}
                          aria-current={item === pagina ? 'page' : undefined}
                          className="list-group-item list-group-item-action"
                          to={adres(item.id)}>
                          {item.titel}
                        </Link>
                      ))}
                    </div>
                  </details>
                )
              )
            })}
          </div>
        </nav>
        <article className="col-lg-8">
          <div className="card">
            <div className="card-body p-md-4 lh-lg">
              <p className="small mb-1">{pagina.groep}</p>
              <h2 className="h4 mb-3">{pagina.titel}</h2>
              {['Beheer', 'Serverinstellingen', 'Plugins'].includes(pagina.groep) && (
                <p className="alert alert-info py-2">Voor beheerders. Beschikbare opties hangen af van de installatie.</p>
              )}
              {pagina.tekst}
            </div>
          </div>
        </article>
      </div>
    </div>
  )
}
