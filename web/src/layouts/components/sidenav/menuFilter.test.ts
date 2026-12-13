import { describe, expect, it } from 'vitest'
import { menuItems } from '@/layouts/components/data'
import { menuVoorRol } from './menuFilter'

describe('downloadoverzicht in navigatie', () => {
  it('verbergt Downloads en Gebruikers alleen voor gewone gebruikers', () => {
    expect(menuVoorRol(menuItems, true).map(x => x.key)).not.toContain('downloads')
    expect(menuVoorRol(menuItems, true).map(x => x.key)).not.toContain('gebruikers')
    expect(menuVoorRol(menuItems, false).map(x => x.key)).toContain('downloads')
  })

  it('groepeert server-, persoonlijke en plugininstellingen onder Instellingen', () => {
    const instellingen = menuItems.find(x => x.key === 'instellingen')!
    expect(instellingen.children?.map(x => x.key)).toEqual([
      'instellingen-server', 'instellingen-persoonlijk', 'instellingen-plugins',
    ])
    expect(instellingen.children?.find(x => x.key === 'instellingen-server')?.children?.map(x => x.key)).toContain('instellingen-meilisearch')
    expect(instellingen.children?.find(x => x.key === 'instellingen-persoonlijk')?.children?.map(x => x.key)).toContain('instellingen-pluginvoorkeuren')
    expect(instellingen.children?.find(x => x.key === 'instellingen-plugins')?.children?.[0].url).toBe('/plugins')
    expect(menuItems.map(x => x.key)).not.toContain('plugins')
  })

  it('laat gewone gebruikers alleen persoonlijke instellingen zien', () => {
    const instellingen = menuVoorRol(menuItems, true).find(x => x.key === 'instellingen')!
    expect(instellingen.children?.map(x => x.key)).toEqual(['instellingen-persoonlijk'])
    expect(instellingen.children?.[0].children?.map(x => x.key)).toContain('instellingen-pluginvoorkeuren')
  })
})
