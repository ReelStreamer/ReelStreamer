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
  return element('article', { className: 'border rounded p-3 mb-3' },
    element('div', { className: 'd-flex align-items-start justify-content-between gap-2 mb-2' },
      element('h3', { className: 'fs-5 mb-0', textContent: d.titel }),
      element('span', { className: 'badge bg-secondary text-nowrap', textContent: `${(d.grootte / 1e9).toFixed(2)} GB` })),
    ...d.bestanden.map(naam => element('small', { textContent: naam })),
    element('div', { className: 'row g-3 mt-1' },
      element('label', { className: 'col-md-4 form-label' }, 'Soort', soort),
      element('label', { className: 'col-md-8 form-label' }, 'Map (bijv. Titel (2026) of Serie/Season 01)', map)),
    knop)
}

async function toon() {
  try {
    const { soorten, downloads } = await (await fetch('downloads')).json()
    lijst.replaceChildren(...(downloads.length ? downloads.map(d => kaart(d, soorten)) : [element('p', { textContent: 'Er zijn geen afgeronde downloads.' })]))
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
    const lijst = element('div', {})
    const meer = element('button', { type: 'button', className: 'btn btn-sm btn-outline-primary mt-2', textContent: 'Meer bestanden tonen' })
    let getoond = 0
    const volgende = () => {
      const deel = bestanden.slice(getoond, getoond + 250)
      lijst.append(...deel.map(b => element('small', { textContent: `${b.pad} (${(b.grootte / 1e9).toFixed(2)} GB)` })))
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
