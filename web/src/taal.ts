import { createElement, Fragment, useEffect, useSyncExternalStore } from 'react'

type Vertalingen = Record<string, string>

const bestanden = import.meta.glob<Vertalingen>('./talen/*.json', {
  eager: true,
  import: 'default',
})
const talen = Object.fromEntries(
  Object.entries(bestanden).map(([pad, waarden]) => [pad.split('/').at(-1)!.replace('.json', ''), waarden]),
)
const standaardTaal = 'nl'
const opslagSleutel = 'reelstreamer.taal'

function leesTaal(): string {
  try {
    const opgeslagen = localStorage.getItem(opslagSleutel)
    return opgeslagen && talen[opgeslagen] ? opgeslagen : standaardTaal
  } catch {
    return standaardTaal
  }
}

let actieveTaal = leesTaal()
const luisteraars = new Set<() => void>()

export const beschikbareTalen = Object.keys(talen).sort()

export function taalNaam(taal: string): string {
  return new Intl.DisplayNames([actieveTaal], { type: 'language' }).of(taal) ?? taal
}

export function huidigeTaal(): string {
  return actieveTaal
}

export function wijzigTaal(taal: string) {
  if (!talen[taal] || taal === actieveTaal) return
  actieveTaal = taal
  try {
    localStorage.setItem(opslagSleutel, taal)
  } catch {
    // De keuze blijft actief voor deze sessie als opslag niet beschikbaar is.
  }
  document.documentElement.lang = taal
  luisteraars.forEach((luisteraar) => luisteraar())
}

export function vertaalTaal(sleutel: string, waarden: Record<string, string | number | null | undefined> = {}): string {
  const tekst = talen[actieveTaal]?.[sleutel] || talen[standaardTaal]?.[sleutel] || sleutel
  return tekst.replace(/\{([^}]+)\}/gu, (placeholder, naam: string) => {
    const waarde = waarden[naam]
    return waarde == null ? placeholder : String(waarde)
  })
}

export function Taalweergave({ children }: { children: React.ReactNode }) {
  const taal = useSyncExternalStore(
    (luisteraar) => {
      luisteraars.add(luisteraar)
      return () => luisteraars.delete(luisteraar)
    },
    () => actieveTaal,
    () => standaardTaal,
  )
  useEffect(() => {
    document.documentElement.lang = taal
  }, [taal])

  // Bij een taalwissel monteert de UI opnieuw zodat ook vertalingen in attributen verversen.
  return createElement(Fragment, { key: taal }, children)
}
