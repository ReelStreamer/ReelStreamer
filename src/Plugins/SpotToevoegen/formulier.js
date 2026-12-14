// In de app staat deze pagina in een venster op hetzelfde adres: neem de stijlen en het thema van de app over.
function neemOpmaakOver() {
  const app = window.parent.document
  for (const stijl of app.querySelectorAll('link[rel="stylesheet"], style')) {
    const kopie = document.importNode(stijl, true)
    // Een relatief adres (zoals ./assets/...) geldt op het adres van de app, niet van deze pagina.
    if (kopie.tagName === 'LINK' && kopie.getAttribute('href')) kopie.href = new URL(kopie.getAttribute('href'), app.location.href).href
    document.head.prepend(kopie)
  }
  const volg = () => { for (const a of app.documentElement.attributes) document.documentElement.setAttribute(a.name, a.value) }
  volg()
  new MutationObserver(volg).observe(app.documentElement, { attributes: true })
}
if (window.parent !== window) try { neemOpmaakOver() } catch { /* ander adres: de eenvoudige opmaak blijft */ }

const formulier = document.getElementById('spot')
const panelen = new Map()
for (const knop of formulier.querySelectorAll('[data-action="panel-collapse"]')) {
  const inhoud = document.getElementById(knop.getAttribute('aria-controls'))
  const paneel = knop.closest('.panel')
  const titel = paneel.querySelector('h2').textContent
  const icoon = knop.querySelector('use')
  const zetOpen = open => {
    inhoud.hidden = !open
    paneel.classList.toggle('panel-collapsed', !open)
    knop.setAttribute('aria-expanded', String(open))
    knop.setAttribute('aria-label', titel + (open ? ' inklappen' : ' uitklappen'))
    icoon.setAttribute('href', '/icons/sprite.svg#' + (open ? 'minus-circle' : 'plus-circle'))
  }
  panelen.set(inhoud, zetOpen)
  knop.addEventListener('click', () => zetOpen(inhoud.hidden))
}

// Maak een ongeldig veld zichtbaar voordat de browser het probeert te focussen.
formulier.addEventListener('invalid', e => {
  panelen.get(e.target.closest('.panel-container'))?.(true)
}, true)

const keuze = document.getElementById('categorie')
const groepen = document.getElementById('groepen')
const status = document.getElementById('status')
const element = (soort, eigenschappen) => Object.assign(document.createElement(soort), eigenschappen)

fetch('categorieen.json').then(r => r.json()).then(categorieen => {
  keuze.append(...categorieen.map(c => element('option', { value: c.code, textContent: c.naam })))
  const toon = () => {
    const gekozen = categorieen.find(c => String(c.code) === keuze.value)
    groepen.replaceChildren(...gekozen.groepen.map(g => {
      const vak = element('fieldset', { className: 'col-md-6 col-xl-4' })
      vak.append(element('legend', { textContent: g.naam }), ...g.codes.map(k => {
        const label = element('label', { className: 'form-check' })
        // Formaat (a) en Bron zijn precies één keuze, de rest mag meerdere. Elke keuzegroep krijgt een eigen naam.
        const een = k.code[0] === 'a' || g.naam === 'Bron'
        label.append(element('input', { className: 'form-check-input', type: een ? 'radio' : 'checkbox', name: een ? 'sub-' + g.naam : 'sub', value: k.code }), element('span', { className: 'form-check-label', textContent: k.label }))
        return label
      }))
      return vak
    }))
  }
  keuze.addEventListener('change', toon)
  toon()
})

// Gekozen bestanden in een eigen lijst: nog eens kiezen voegt toe, en elk bestand kan er weer uit.
const kiezer = formulier.querySelector('input[name="bestanden"]')
const lijst = document.getElementById('bestandenlijst')
let gekozenBestanden = []
const grootte = n => n >= 1e9 ? (n / 1e9).toFixed(2) + ' GB' : n >= 1e6 ? (n / 1e6).toFixed(1) + ' MB' : Math.ceil(n / 1e3) + ' kB'
const toonBestanden = () => {
  lijst.replaceChildren(...gekozenBestanden.map(bestand => {
    const regel = element('li', { className: 'list-group-item d-flex align-items-center gap-3' })
    const weg = element('button', { type: 'button', className: 'btn btn-sm btn-outline-danger', textContent: 'Verwijderen' })
    weg.addEventListener('click', () => { gekozenBestanden = gekozenBestanden.filter(b => b !== bestand); toonBestanden() })
    regel.append(element('span', { className: 'me-auto text-break', textContent: bestand.name }), element('span', { className: 'text-nowrap', textContent: grootte(bestand.size) }), weg)
    return regel
  }))
  document.getElementById('bestandentotaal').textContent = gekozenBestanden.length
    ? `${gekozenBestanden.length} bestand(en), samen ${grootte(gekozenBestanden.reduce((som, b) => som + b.size, 0))}` : ''
}
kiezer.addEventListener('change', () => {
  const zelfde = (a, b) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified
  gekozenBestanden.push(...[...kiezer.files].filter(nieuw => !gekozenBestanden.some(b => zelfde(b, nieuw))))
  kiezer.value = ''
  toonBestanden()
})

async function volg(taak) {
  for (;;) {
    const s = await (await fetch('status/' + taak)).json()
    status.textContent = s.klaar ? s.melding : s.fase + (s.totaal ? ` ${s.gedaan}/${s.totaal} delen (${Math.floor(100 * s.gedaan / s.totaal)}%)` : '…')
    if (s.klaar) return
    await new Promise(r => setTimeout(r, 2000))
  }
}

formulier.addEventListener('submit', async e => {
  e.preventDefault()
  if (!confirm('Deze spot wordt openbaar op Usenet geplaatst en is niet terug te halen. Doorgaan?')) return
  const knop = formulier.querySelector('button[type="submit"]')
  const gegevens = new FormData(formulier)
  gegevens.append('bevestig', 'ja')
  // De keuzerondjes gaan als gewone "sub" mee, de bestanden uit de lijst in plaats van uit het veld.
  for (const [naam, waarde] of [...gegevens]) if (naam.startsWith('sub-')) { gegevens.delete(naam); gegevens.append('sub', waarde) }
  gegevens.delete('bestanden')
  for (const bestand of gekozenBestanden) gegevens.append('bestanden', bestand)
  knop.disabled = true
  status.textContent = 'Bezig met plaatsen…'
  try {
    const antwoord = await fetch('publiceren', { method: 'POST', body: gegevens })
    const uitslag = await antwoord.json()
    if (!uitslag.taak) status.textContent = uitslag.melding
    else await volg(uitslag.taak)
  } catch {
    status.textContent = 'Publiceren is niet bevestigd. Controleer Spotnet voordat je opnieuw probeert.'
  } finally {
    knop.disabled = false
  }
})
