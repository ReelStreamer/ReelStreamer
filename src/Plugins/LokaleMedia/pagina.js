// In de app staat deze pagina in een venster op hetzelfde adres: neem de stijlen en het thema van de app over.
function neemOpmaakOver() {
  const app = window.parent.document
  for (const stijl of app.querySelectorAll('link[rel="stylesheet"], style')) {
    const kopie = document.importNode(stijl, true)
    if (kopie.tagName === 'LINK' && kopie.getAttribute('href')) kopie.href = new URL(kopie.getAttribute('href'), app.location.href).href
    document.head.prepend(kopie)
  }
  const volgThema = () => { for (const a of app.documentElement.attributes) document.documentElement.setAttribute(a.name, a.value) }
  volgThema()
  new MutationObserver(volgThema).observe(app.documentElement, { attributes: true })
}
if (window.parent !== window) try { neemOpmaakOver() } catch { /* ander adres: de eenvoudige opmaak blijft */ }

const lijst = document.getElementById('lijst')
const status = document.getElementById('status')
const element = (soort, eigenschappen, ...kinderen) => {
  const e = Object.assign(document.createElement(soort), eigenschappen)
  e.append(...kinderen)
  return e
}

async function volg() {
  for (;;) {
    const s = await (await fetch('status')).json()
    status.textContent = s.bezig ? `${s.melding} ${s.procent}%` : s.melding
    if (!s.bezig) return
    await new Promise(r => setTimeout(r, 1500))
  }
}

const SOORTEN = { film: 'Film', serie: 'Serie', audio: 'Audio', boek: 'Boek', afbeelding: 'Afbeelding', overig: 'Overig' }
function soortVan(naam) {
  if (/\.(mkv|mp4|m4v|avi|ts|m2ts|webm|mov|wmv|mpg)$/i.test(naam)) return /(^|[^a-z0-9])(s\d{1,2}[ ._-]?e\d{1,3}|\d{1,2}x\d{2,3})(?!\d)/i.test(naam) ? 'serie' : 'film'
  if (/\.(mp3|flac|m4a|aac|ogg|opus|wav)$/i.test(naam)) return 'audio'
  if (/\.(pdf|epub|cbr|cbz|mobi|azw3?)$/i.test(naam)) return 'boek'
  if (/\.(jpe?g|png|gif|webp|bmp|tiff?)$/i.test(naam)) return 'afbeelding'
  return 'overig'
}
const titelVan = naam => naam.replace(/\.[a-z0-9]{2,5}$/i, '')
const grootteTekst = bytes => `${(bytes / 1e9).toFixed(2)} GB`

function bestandKaart(b, hoes) {
  return element('div', { className: 'position-relative text-white overflow-hidden rounded shadow-sm', style: 'aspect-ratio:2/3;background:#1f2430' },
    ...(hoes ? [element('img', { src: hoes, alt: '', loading: 'lazy', className: 'position-absolute w-100 h-100', style: 'object-fit:cover', onerror: e => { e.target.style.display = 'none' } })] : []),
    element('div', { className: 'position-absolute w-100 h-100', style: 'background:linear-gradient(to top,#000f,#000a 25%,transparent 65%)' }),
    element('div', { className: 'position-relative d-flex justify-content-between p-2' },
      element('span', { className: 'badge bg-dark', textContent: SOORTEN[soortVan(b.naam)] }),
      element('span', { className: 'badge bg-dark', textContent: grootteTekst(b.grootte) })),
    element('div', { className: 'position-relative mt-auto p-2' },
      element('h4', { className: 'h6 text-white text-break mb-0', title: b.naam, textContent: titelVan(b.naam) })))
}

const FILTERS = [['alle', 'Alle titels'], ['film', 'Films'], ['serie', 'Series'], ['audio', 'Audio'], ['boek', 'Boeken'], ['afbeelding', 'Afbeeldingen'], ['overig', 'Overig']]
let filter = 'alle'

function kaart(d, eigen) {
  const soort = element('select', { className: 'form-select' }, ...[['films', 'Film'], ['series', 'Serie'], ['muziek', 'Muziek'], ...eigen.map(r => [r.naam, r.naam])].map(([value, textContent]) => element('option', { value, textContent })))
  soort.value = d.soort
  const map = element('input', { className: 'form-control', value: d.map })
  const knop = element('button', { type: 'button', className: 'btn btn-primary mt-3', textContent: 'Naar mijn media' })
  knop.addEventListener('click', async () => {
    if (!confirm(`${d.titel} verplaatsen naar ${soort.selectedOptions[0].textContent.toLowerCase()} / ${map.value}?`)) return
    knop.disabled = true
    const antwoord = await fetch('verplaats', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: d.id, soort: soort.value, map: map.value }) })
    status.textContent = (await antwoord.json()).melding
    if (antwoord.status === 202) {
      await volg()
      await toon()
    }
    knop.disabled = false
  })
  const hoes = d.spot ? `/api/spots/${encodeURIComponent(d.spot)}/afbeelding?breedte=300` : ''
  const getoond = filter === 'alle' ? d.bestanden : d.bestanden.filter(b => soortVan(b.naam) === filter)
  if (!getoond.length) return null
  return element('article', { className: 'border rounded p-3 mb-3' },
    element('div', { className: 'd-flex align-items-start justify-content-between gap-2 mb-2' },
      element('h3', { className: 'fs-5 mb-0', textContent: d.titel }),
      element('span', { className: 'badge bg-secondary text-nowrap', textContent: grootteTekst(d.grootte) })),
    element('div', { className: 'mb-2', style: 'display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 9rem), 1fr));gap:0.5rem' },
      ...getoond.map(b => bestandKaart(b, hoes))),
    element('div', { className: 'row g-3 mt-1' },
      element('label', { className: 'col-md-4 form-label' }, 'Soort', soort),
      element('label', { className: 'col-md-8 form-label' }, 'Map (bijv. Titel (2026) of Serie/Season 01)', map)),
    knop)
}

function filterbalk() {
  const balk = element('div', { className: 'd-flex flex-wrap gap-2 mb-3' })
  balk.append(...FILTERS.map(([waarde, naam]) => {
    const knop = element('button', { type: 'button', className: `btn btn-sm ${waarde === filter ? 'btn-primary' : 'btn-outline-primary'}`, textContent: naam })
    knop.addEventListener('click', () => { filter = waarde; toon(false) })
    return knop
  }))
  return balk
}

let laatsteDownloads = null
async function toon(ververs = true) {
  try {
    if (ververs || !laatsteDownloads) laatsteDownloads = await (await fetch('downloads')).json()
    const { soorten, downloads } = laatsteDownloads
    const kaarten = downloads.map(d => kaart(d, soorten)).filter(Boolean)
    lijst.replaceChildren(filterbalk(), ...(kaarten.length ? kaarten : [element('p', { textContent: 'Er zijn geen afgeronde downloads.' })]))
  } catch {
    status.textContent = 'De downloads konden niet worden geladen.'
  }
}

const mappen = document.getElementById('mappen')
const indexeer = document.getElementById('indexeer')

function mapRegel(map) {
  const bestanden = map.bestanden ?? []
  const details = element('details', {},
    element('summary', { textContent: `${map.soort}: ${map.fout ?? `${bestanden.length} bestanden`}` }),
    element('small', { textContent: map.map }))
  if (bestanden.length) {
    const lijst = element('div', { className: 'mt-2', style: 'display:grid;grid-template-columns:repeat(auto-fill, minmax(min(100%, 9rem), 1fr));gap:0.5rem' })
    const meer = element('button', { type: 'button', className: 'btn btn-sm btn-outline-primary mt-2', textContent: 'Meer bestanden tonen' })
    let getoond = 0
    const volgende = () => {
      const deel = bestanden.slice(getoond, getoond + 250)
      lijst.append(...deel.map(b => bestandKaart({ naam: b.pad, grootte: b.grootte }, '')))
      getoond += deel.length
      meer.hidden = getoond >= bestanden.length
    }
    details.addEventListener('toggle', () => { if (details.open && getoond === 0) volgende() })
    meer.addEventListener('click', volgende)
    meer.hidden = true
    details.append(lijst, meer)
  }
  return element('li', { className: 'list-group-item' }, details)
}

async function toonMappen(opnieuw) {
  indexeer.disabled = true
  try {
    const antwoord = await fetch(`bestanden${opnieuw ? '?opnieuw=true' : ''}`)
    if (!antwoord.ok) throw new Error('Index niet beschikbaar')
    const inhoud = await antwoord.json()
    mappen.replaceChildren(...(inhoud.length ? inhoud.map(mapRegel) : [element('li', {
      className: 'list-group-item text-muted', textContent: 'Geen mappen ingesteld.',
    })]))
  } catch {
    mappen.replaceChildren(element('li', { className: 'list-group-item text-danger', textContent: 'De mappen konden niet worden gelezen.' }))
  }
  indexeer.disabled = false
}

async function toonSlapers() {
  try {
    const slapers = (await (await fetch('mappen')).json()).filter(m => m.fout)
    document.getElementById('slapers').replaceChildren(...slapers.map(m => element('div', { className: 'alert alert-warning', role: 'alert', textContent: `In slaapstand: ${m.map}. ${m.fout} Er wordt elke 5 minuten opnieuw getest.` })))
  } catch { /* de volgende keer opnieuw */ }
}

indexeer.addEventListener('click', () => toonMappen(true))
toonSlapers()
setInterval(toonSlapers, 60000)
toon()
toonMappen(false)
volg()
