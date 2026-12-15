import { useEffect, useRef, useState, type RefObject } from 'react'
import Sortable from 'sortablejs'

export default function useSleepbareTabvolgorde(
  lijst: RefObject<HTMLElement | null>,
  opslag: string,
  lees: () => string[],
  bewaar: (sleutels: string[]) => void,
) {
  const [volgorde, zetVolgorde] = useState(lees)
  const acties = useRef({ lees, bewaar })

  useEffect(() => {
    acties.current = { lees, bewaar }
  }, [lees, bewaar])

  useEffect(() => {
    zetVolgorde(acties.current.lees())
  }, [opslag])

  useEffect(() => {
    const element = lijst.current
    if (!element) return

    const sortable = Sortable.create(element, {
      draggable: '[data-tab]',
      animation: 150,
      onEnd: ({ item, from, oldIndex, newIndex }) => {
        if (oldIndex === undefined || oldIndex === newIndex) return
        const nieuw = [...from.children]
          .map((kind) => (kind as HTMLElement).dataset.tab)
          .filter((sleutel): sleutel is string => Boolean(sleutel))
        // Zet het DOM terug; React past de volgorde toe vanuit state.
        from.removeChild(item)
        from.insertBefore(item, from.children[oldIndex] ?? null)
        acties.current.bewaar(nieuw)
        zetVolgorde(acties.current.lees())
      },
    })

    return () => sortable.destroy()
  }, [lijst, opslag])

  return volgorde
}
