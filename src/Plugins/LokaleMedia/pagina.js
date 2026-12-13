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
  const soort = element('select', {}, ...[['films', 'Film'], ['series', 'Serie'], ['muziek', 'Muziek'], ...eigen.map(r => [r.naam, r.naam])].map(([value, textContent]) => element('option', { value, textContent })))
  soort.value = d.soort
  const map = element('input', { value: d.map, })
  const knop = element('button', { type: 'button', textContent: 'Naar mijn media' })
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
  return element('article', {},
    element('h2', { textContent: d.titel }),
    ...d.bestanden.map(naam => element('small', { textContent: naam })),
    element('small', { textContent: `${(d.grootte / 1e9).toFixed(2)} GB` }),
    element('label', {}, 'Soort', soort),
    element('label', {}, 'Map (bijv. Titel (2026) of Serie/Season 01)', map),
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

async function toonMappen(opnieuw) {
  indexeer.disabled = true
  try {
    const inhoud = await (await fetch(`bestanden${opnieuw ? '?opnieuw=true' : ''}`)).json()
    mappen.replaceChildren(...inhoud.map(m => element('details', {},
      element('summary', { textContent: `${m.soort}: ${m.fout ?? `${m.bestanden.length} bestanden`}` }),
      element('small', { textContent: m.map }),
      ...m.bestanden.map(b => element('small', { textContent: `${b.pad} (${(b.grootte / 1e9).toFixed(2)} GB)` })))))
  } catch {
    mappen.replaceChildren(element('p', { textContent: 'De mappen konden niet worden gelezen.' }))
  }
  indexeer.disabled = false
}

async function toonSlapers() {
  try {
    const slapers = (await (await fetch('mappen')).json()).filter(m => m.fout)
    document.getElementById('slapers').replaceChildren(...slapers.map(m => element('p', { textContent: `In slaapstand: ${m.map}. ${m.fout} Er wordt elke 5 minuten opnieuw getest.` })))
  } catch { /* de volgende keer opnieuw */ }
}

indexeer.addEventListener('click', () => toonMappen(true))
toonSlapers()
setInterval(toonSlapers, 60000)
toon()
toonMappen(false)
volg()
