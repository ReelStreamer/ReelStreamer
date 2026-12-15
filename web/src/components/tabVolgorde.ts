import { leesVolgordeVan, opVolgorde } from '@/helpers/volgorde'

export function opTabVolgorde<T>(balk: string, tabs: readonly T[], sleutel: (tab: T) => string): T[] {
  return opVolgorde(tabs, sleutel, leesVolgordeVan(balk))
}
