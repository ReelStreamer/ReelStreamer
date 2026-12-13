// Eén vorm voor "laden, mislukt, of tonen".
import type { ReactNode } from 'react'
import type { UseQueryResult } from '@tanstack/react-query'

type Props<T> = { vraag: UseQueryResult<T>; laden: string; mislukt: string; children: (gegevens: T) => ReactNode }

export default function Laad<T>({ vraag, laden, mislukt, children }: Props<T>) {
  return (
    <>
      {vraag.isPending && <p role="status">{laden}</p>}
      {vraag.isError && !vraag.data && (
        <div role="alert">
          <p>{mislukt}</p>
          <button className="btn btn-sm btn-outline-primary" type="button" onClick={() => void vraag.refetch()}>Opnieuw proberen</button>
        </div>
      )}
      {vraag.data && children(vraag.data)}
    </>
  )
}
