import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { Button, Dropdown } from 'react-bootstrap'
import { useWeergave } from '@/views/spots/filterState/useWeergave'
import { usePluginActies, voerActieUit, type PluginActie } from './pluginActies'

// De mediaspelers komen samen in één knop "Naar mediaspeler".
const SPELERS = ['plexstreamer', 'kodistreamer']

type Props = { messageId?: string; nzbId?: string; categorie?: number; className?: string; variant?: string; verborgen?: string[] }

// Met een nzbId horen de acties bij een NZB, anders bij een spot.
// Een uitgezette knop (instellingen, weergave) verdwijnt overal: kaart, lijst, detail en NZB.
const PluginActieKnoppen = ({ messageId, nzbId, categorie, className = '', variant = 'primary', verborgen = [] }: Props) => {
  const acties = usePluginActies(nzbId ? 'nzb' : 'spot', categorie)
  const [bezig, setBezig] = useState('')
  const uit = [...(useWeergave().verborgenKnoppen ?? []), ...verborgen]
  const zichtbaar = acties.filter((a) => !uit.includes(`${a.plugin}/${a.id}`))
  const spelers = zichtbaar.filter((a) => SPELERS.includes(a.plugin))
  const voerUit = (a: PluginActie) => {
    setBezig(`${a.plugin}/${a.id}`)
    void voerActieUit(a, nzbId ? { nzbId } : { messageId }).finally(() => setBezig(''))
  }
  const teken = (naam: string) => <><svg className="sa-icon kaart-icoon d-inline-block align-text-bottom" aria-hidden="true"><use href={`/icons/sprite.svg#${naam}`}></use></svg>{' '}</>

  return <>
    {zichtbaar.filter((a) => !SPELERS.includes(a.plugin)).map((a) => (
      <Button key={`${a.plugin}/${a.id}`} size="sm" variant={variant} className={`${className} text-nowrap`} disabled={bezig === `${a.plugin}/${a.id}`} onClick={() => voerUit(a)}>
        {a.icoon && teken(a.icoon)}{a.label}
      </Button>
    ))}
    {spelers.length > 0 && (
      <Dropdown className="d-inline-block">
        <Dropdown.Toggle size="sm" variant={variant} className={`${className} text-nowrap`} disabled={bezig !== ''}>{teken('plus')}{vertaalTaal('auto.naar_mediaspeler_8269f4ce')}</Dropdown.Toggle>
        <Dropdown.Menu popperConfig={{ strategy: 'fixed' }} renderOnMount>
          {spelers.map((a) => <Dropdown.Item key={`${a.plugin}/${a.id}`} onClick={() => voerUit(a)}>{a.label}</Dropdown.Item>)}
        </Dropdown.Menu>
      </Dropdown>
    )}
  </>
}

export default PluginActieKnoppen
