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
      const vak = element('fieldset', {})
      vak.append(element('legend', { textContent: g.naam }), ...g.codes.map(k => {
        const label = element('label', {})
        // Formaat (a) is precies één keuze, de rest mag meerdere.
        label.append(element('input', { type: k.code[0] === 'a' ? 'radio' : 'checkbox', name: 'sub', value: k.code }), ' ' + k.label)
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
