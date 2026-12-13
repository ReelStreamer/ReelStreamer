// De bestanden uit de NZB.
import { Alert } from 'react-bootstrap'
import { useSabIngebouwd } from '@/onderdelen/pluginActies'
import Bestanden from './Bestanden'
import type { NzbVraag } from './useNzbBestanden'

export default function BestandenTab({ heeftNzb, bestanden }: { heeftNzb: boolean; bestanden: NzbVraag }) {
  const sab = useSabIngebouwd()
  return (
    <>
      {!heeftNzb && <p>Deze spot heeft geen NZB.</p>}
      {bestanden.isLoading && <p role="status">NZB ophalen…</p>}
      {bestanden.isError && <Alert variant="danger">{bestanden.error.message}</Alert>}
      {bestanden.data && <Bestanden key={bestanden.data.id} nzb={bestanden.data} sab={sab} />}
    </>
  )
}
