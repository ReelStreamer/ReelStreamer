// De bestanden uit de NZB.
import { vertaalTaal } from '@/taal'
import { Alert } from 'react-bootstrap'
import { useSabIngebouwd } from '@/onderdelen/pluginActies'
import Bestanden from './Bestanden'
import type { NzbVraag } from './useNzbBestanden'

export default function BestandenTab({ heeftNzb, bestanden }: { heeftNzb: boolean; bestanden: NzbVraag }) {
  const sab = useSabIngebouwd()
  return (
    <>
      {!heeftNzb && <p>{vertaalTaal('auto.deze_spot_heeft_geen_nzb_01bd7570')}</p>}
      {bestanden.isLoading && <p role="status">{vertaalTaal('auto.nzb_ophalen_1f379678')}</p>}
      {bestanden.isError && <Alert variant="danger">{bestanden.error.message}</Alert>}
      {bestanden.data && <Bestanden key={bestanden.data.id} nzb={bestanden.data} sab={sab} />}
    </>
  )
}
