// Hét paneel: titelbalk, in- en uitklappen, verslepen. Gebruik dit in plaats van een losse Card.
import { vertaalTaal } from '@/taal'
import type { ReactNode } from 'react'
import ComponentCard from '@/components/ComponentCard'

type Props = {
  titel: ReactNode
  bijschrift?: ReactNode
  onthoud?: string // eigen cookienaam voor ingeklapt/uitgeklapt
  className?: string
  children: ReactNode
}

export default function Paneel({ titel, bijschrift, onthoud, className, children }: Props) {
  return (
    <ComponentCard title={<h2>{titel}{bijschrift !== undefined && <> <span className="fw-light"><i>{bijschrift}</i></span></>}</h2>} toolbox zonderSluiten onthoud={onthoud}>
      <div className={className ? vertaalTaal('auto.panel_content_classname_8e7faf5e', { className: className }) : "panel-content"}>{children}</div>
    </ComponentCard>
  )
}
