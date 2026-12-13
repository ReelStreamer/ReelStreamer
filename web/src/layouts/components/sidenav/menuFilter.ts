import type { MenuItemType } from '@/types/layout'

export const menuVoorRol = (items: MenuItemType[], gewoneGebruiker: boolean): MenuItemType[] =>
  items.flatMap((item): MenuItemType[] => {
    if (gewoneGebruiker && ['gebruikers', 'downloads', 'instellingen-server', 'instellingen-plugins'].includes(item.key)) return []
    if (!item.children) return [item]
    const children = menuVoorRol(item.children, gewoneGebruiker)
    return children.length ? [{ ...item, children }] : []
  })
