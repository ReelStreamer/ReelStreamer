// Hét paneel: titelbalk, in- en uitklappen, verslepen. Gebruik dit in plaats van een losse Card.
import type { ReactNode } from 'react'
import ComponentCard from '@/components/ComponentCard'

type Props = { titel: ReactNode; bijschrift?: ReactNode; children: ReactNode }

export default function Paneel({ titel, bijschrift, children }: Props) {
  return (
    <ComponentCard title={<h2>{titel}{bijschrift !== undefined && <> <span className="fw-light"><i>{bijschrift}</i></span></>}</h2>} toolbox zonderSluiten>
      <div className="panel-content">{children}</div>
    </ComponentCard>
  )
}
