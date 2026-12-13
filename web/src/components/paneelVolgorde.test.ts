import { describe, expect, it } from 'vitest'
import { zetVolgordeVan } from '@/helpers/volgorde'
import { pasPaneelVolgordeToe } from './paneelVolgorde'

describe('paneelvolgorde', () => {
  it('herstelt alleen de opgeslagen volgorde van panelen op hetzelfde scherm', () => {
    zetVolgordeVan('volgorde', ['tweede-1', 'eerste-1'], '')
    const container = document.createElement('div')
    const maakPaneel = (id: string, titel: string) => {
      const wrapper = document.createElement('div')
      const paneel = document.createElement('div')
      paneel.className = 'panel panel-icon'
      paneel.dataset.paneelVolgordeId = id
      paneel.innerHTML = `<div class="panel-hdr"><h2>${titel}</h2></div>`
      wrapper.appendChild(paneel)
      return wrapper
    }
    container.append(maakPaneel('eerste-1', 'Eerste'), maakPaneel('tweede-1', 'Tweede'), maakPaneel('derde-1', 'Derde'))

    pasPaneelVolgordeToe(container, 'volgorde')

    expect([...container.children].map(element => element.querySelector('h2')?.textContent)).toEqual(['Tweede', 'Eerste', 'Derde'])
  })
})
