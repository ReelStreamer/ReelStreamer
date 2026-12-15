import { vertaalTaal } from '@/taal'
import { useState } from 'react'
import { Alert, Spinner } from 'react-bootstrap'

export default function TorrentVideo({ bron }: { bron: string }) {
  const [status, zetStatus] = useState<'bufferen' | 'gereed' | 'fout'>('bufferen')

  return (
    <>
      {status === 'bufferen' && <p role="status"><Spinner size="sm" className="me-2" />{vertaalTaal('auto.torrent_bufferen_77797ab4')}</p>}
      {status === 'fout' && <Alert variant="danger">{vertaalTaal('auto.de_video_kon_niet_worden_afgespeeld_probeer_opnieuw__70765c36')}</Alert>}
      <video controls autoPlay playsInline className="w-100 rounded bg-black" style={{ maxHeight: '75vh' }} src={bron}
        onWaiting={() => zetStatus('bufferen')} onCanPlay={() => zetStatus('gereed')} onPlaying={() => zetStatus('gereed')}
        onError={() => zetStatus('fout')}>
        {vertaalTaal('auto.je_browser_kan_deze_video_niet_afspelen_b6ad07bd')}
      </video>
    </>
  )
}
