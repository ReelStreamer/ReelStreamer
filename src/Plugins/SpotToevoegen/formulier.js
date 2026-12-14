// In de app staat deze pagina in een venster op hetzelfde adres: neem de stijlen en het thema van de app over.
function neemOpmaakOver() {
  const app = window.parent.document
  for (const stijl of app.querySelectorAll('link[rel="stylesheet"], style')) document.head.prepend(document.importNode(stijl, true))
  const volg = () => { for (const a of app.documentElement.attributes) document.documentElement.setAttribute(a.name, a.value) }
  volg()
  new MutationObserver(volg).observe(app.documentElement, { attributes: true })
}
if (window.parent !== window) try { neemOpmaakOver() } catch { /* ander adres: de eenvoudige opmaak blijft */ }

const formulier = document.getElementById('spot')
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
        // Formaat (a) is precies één keuze, de rest mag meerdere.
        label.append(element('input', { className: 'form-check-input', type: k.code[0] === 'a' ? 'radio' : 'checkbox', name: 'sub', value: k.code }), element('span', { className: 'form-check-label', textContent: k.label }))
        return label
      }))
      return vak
    }))
  }
  keuze.addEventListener('change', toon)
  toon()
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
  const knop = formulier.querySelector('button')
  const gegevens = new FormData(formulier)
  gegevens.append('bevestig', 'ja')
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
