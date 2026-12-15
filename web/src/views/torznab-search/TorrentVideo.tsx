import { useState } from 'react'
import { Alert, Spinner } from 'react-bootstrap'

export default function TorrentVideo({ bron }: { bron: string }) {
  const [status, zetStatus] = useState<'bufferen' | 'gereed' | 'fout'>('bufferen')

  return (
    <>
      {status === 'bufferen' && <p role="status"><Spinner size="sm" className="me-2" />Torrent bufferen…</p>}
      {status === 'fout' && <Alert variant="danger">De video kon niet worden afgespeeld. Probeer opnieuw of kies een ander bestand.</Alert>}
      <video controls autoPlay playsInline className="w-100 rounded bg-black" style={{ maxHeight: '75vh' }} src={bron}
        onWaiting={() => zetStatus('bufferen')} onCanPlay={() => zetStatus('gereed')} onPlaying={() => zetStatus('gereed')}
        onError={() => zetStatus('fout')}>
        Je browser kan deze video niet afspelen.
      </video>
    </>
  )
}
