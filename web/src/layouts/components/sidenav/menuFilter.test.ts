import { describe, expect, it } from 'vitest'
import { menuItems } from '@/layouts/components/data'
import { menuVoorRol } from './menuFilter'

describe('downloadoverzicht in navigatie', () => {
  it('verbergt Downloads en Gebruikers alleen voor gewone gebruikers', () => {
    expect(menuVoorRol(menuItems, true).map(x => x.key)).not.toContain('downloads')
    expect(menuVoorRol(menuItems, true).map(x => x.key)).not.toContain('gebruikers')
    expect(menuVoorRol(menuItems, false).map(x => x.key)).toContain('downloads')
  })

  it('zet server-, persoonlijke en plugininstellingen los in het menu', () => {
    const groep = (key: string) => menuItems.find(x => x.key === key)!
    expect(menuItems.map(x => x.key)).not.toContain('instellingen')
    expect(groep('instellingen-server').children?.map(x => x.key)).toContain('instellingen-meilisearch')
    expect(groep('instellingen-persoonlijk').children?.map(x => x.key)).toContain('instellingen-pluginvoorkeuren')
    expect(groep('instellingen-plugins').children?.[0].url).toBe('/plugins')
  })

  it('laat gewone gebruikers alleen persoonlijke instellingen zien', () => {
    const sleutels = menuVoorRol(menuItems, true).map(x => x.key)
    expect(sleutels).toContain('instellingen-persoonlijk')
    expect(sleutels).not.toContain('instellingen-server')
    expect(sleutels).not.toContain('instellingen-plugins')
  })
})
