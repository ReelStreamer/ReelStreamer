import { vertaalTaal } from '@/taal'
import { scrollToElement } from '@/helpers/layout'
import type { MenuItemType } from '@/types/layout'
import { useEffect, useState, type CSSProperties } from 'react'
import { Collapse } from 'react-bootstrap'
import { Link, useLocation } from 'react-router'
import { basePath } from '@/helpers'

const MenuItemWithChildren = ({
  item,
  openMenuKey,
  setOpenMenuKey,
  level = 0,
  openKeys,
}: {
  item: MenuItemType
  openMenuKey: string | null
  setOpenMenuKey: (key: string | null) => void
  level?: number
  openKeys?: Set<string>
}) => {
  const { pathname, search } = useLocation()
  const isTopLevel = level === 0

  const [localOpen, setLocalOpen] = useState(false)
  const [didAutoOpen, setDidAutoOpen] = useState(false)

  const isChildActive = (children: MenuItemType[]): boolean =>
    children.some((child) => (child.url && (pathname.endsWith(child.url) || pathname + search === child.url)) || (child.children && isChildActive(child.children)))

  const isActive = isChildActive(item.children || [])

  const isOpen = openKeys && openKeys.has(item.key) ? true : isTopLevel ? openMenuKey === item.key : localOpen

  useEffect(() => {
    if (isTopLevel && isActive && !didAutoOpen) {
      setOpenMenuKey(item.key)
      setDidAutoOpen(true)
    }
    if (!isTopLevel && isActive && !didAutoOpen) {
      setLocalOpen(true)
      setDidAutoOpen(true)
    }
  }, [isActive, isTopLevel, item.key, setOpenMenuKey, didAutoOpen])

  const toggleOpen = () => {
    if (isTopLevel) {
      setOpenMenuKey(isOpen ? null : item.key)
    } else {
      setLocalOpen((prev) => !prev)
    }
  }

  return (
    <li className={`nav-item has-ul ${!isOpen && isActive ? "active" : ''}`}>
      <a onClick={toggleOpen} aria-expanded={isOpen}>
        {item.icon && (
          <svg className="sa-icon">
            <use href={basePath + item.icon}></use>
          </svg>
        )}
        <span className="nav-link-text">{item.label}</span>
        <div className="ms-auto">
          {item.badge && <span className={`badge me-4  bg-${item.badge.variant}-700`}>{item.badge.text}</span>}
          <span className="collapse-sign">
            <i className="sa sa-chevron-up"></i>
          </span>
        </div>
      </a>
      <Collapse in={isOpen}>
        <div>
          <ul className="d-flex">
            {(item.children || []).map((child) =>
              child.children ? (
                <MenuItemWithChildren key={child.key} item={child} openMenuKey={openMenuKey} setOpenMenuKey={setOpenMenuKey} level={level + 1} />
              ) : (
                <MenuItem key={child.key} item={child} />
              ),
            )}
          </ul>
        </div>
      </Collapse>
    </li>
  )
}

const MenuItem = ({ item }: { item: MenuItemType }) => {
  const { pathname, search } = useLocation()
  const huidig = new URLSearchParams(search)
  let naar = item.url ?? '/'
  let isActive: boolean | '' | undefined
  if (item.teller) {
    // Categorie: het zoekwoord gaat mee, en alleen de categorie bepaalt welke regel aan staat.
    const doel = new URLSearchParams(naar.split('?')[1])
    isActive = pathname === '/' && huidig.get('categorie') === doel.get('categorie')
    for (const naam of ['q', 'veld', 'jaar']) {
      const waarde = pathname === '/' ? huidig.get(naam) : null
      if (waarde) doel.set(naam, waarde)
    }
    naar = doel.size ? `/?${doel}` : '/'
  } else {
    // Adressen met ?... moeten precies kloppen; zonder ?tab niet aan op een ander tabblad.
    isActive = item.url && (item.url.includes('?') || item.url === '/' ? pathname + search === item.url : pathname.endsWith(item.url) && (item.elkeTab || !huidig.has('tab')))
  }

  return (
    <li className={`${isActive ? "active" : ''}`}>
      <Link target={item.target} to={naar} className={` ${isActive ? "active" : ''}`}>
        {item.icon && (
          <svg className="sa-icon" aria-hidden="true">
            <use href={basePath + item.icon}></use>
          </svg>
        )}
        <span className="nav-link-text">{item.label}</span>
        {item.teller && item.badge && (
          <span className="badge menu-teller" style={{ '--tegel': item.kleur } as CSSProperties} title={vertaalTaal('auto.nieuw_in_de_laatste_24_uur_5147b291')}>
            {item.badge.text}
          </span>
        )}
        {!item.teller && item.badge && <span className={`badge  badge-end ms-auto bg-${item.badge.variant}`}>{item.badge.text}</span>}
      </Link>
    </li>
  )
}

const AppMenu = ({ menuItems, openKeys }: { menuItems: MenuItemType[]; openKeys?: Set<string> }) => {
  const [openMenuKey, setOpenMenuKey] = useState<string | null>(null)
  const [ingeklapt, zetIngeklapt] = useState<Record<string, boolean>>({})

  const scrollToActiveLink = () => {
    const activeItem: HTMLAnchorElement | null = document.querySelector('li.active')
    if (activeItem) {
      const simpleBarContent = document.querySelector('#sidenav .simplebar-content-wrapper')
      if (simpleBarContent) {
        const offset = activeItem.offsetTop - window.innerHeight * 0.4
        scrollToElement(simpleBarContent, offset, 500)
      }
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(scrollToActiveLink, 100)
    return () => window.clearTimeout(timer)
  }, [])

  let toonSectie = true
  return (
    <ul className="nav-menu d-flex">
      {menuItems.map((item) => {
        if (item.isTitle) {
          const inklapbaar = !openKeys && (item.key === 'werkruimte' || item.key === 'beheer')
          toonSectie = !inklapbaar || !ingeklapt[item.key]
          return (
            <li className={inklapbaar ? "nav-title nav-sectie" : "nav-title"} key={item.key}>
              {inklapbaar ? (
                <button type="button" className="nav-sectie-knop" aria-label={item.label} aria-expanded={toonSectie}
                  onClick={() => zetIngeklapt((vorige) => ({ ...vorige, [item.key]: !vorige[item.key] }))}>
                  <span>{item.label}</span>
                  <svg className="sa-icon" aria-hidden="true">
                    <use href={basePath + `/icons/sprite.svg#chevron-${toonSectie ? "up" : "down"}`} />
                  </svg>
                </button>
              ) : <span>{item.label}</span>}
            </li>
          )
        }
        if (!toonSectie) return null
        return item.children
          ? <MenuItemWithChildren key={item.key} item={item} openMenuKey={openMenuKey} setOpenMenuKey={setOpenMenuKey} openKeys={openKeys} />
          : <MenuItem key={item.key} item={item} />
      })}
    </ul>
  )
}

export default AppMenu
