import { useQuery, useQueryClient } from '@tanstack/react-query'
import { haal } from '@/api/client'
import ApexChartClient from '@/components/client-wrappers/ApexChartClient'
import { vertaalTaal } from '@/taal'
import { grafiekOpties, mb, metPunt, reeksen, type Punt } from './verkeerGrafiek'

type Stream = { id: string; titel: string; ontvangen: number; verzonden: number; begin: number }
type Meting = { meting: number; streams: Stream[] }
type Verloop = { meting: Meting; punten: Record<string, Punt[]> }

const queryKey = ['live-streams'] as const
const opties = () => grafiekOpties(false)

/** Voegt per titel de snelheid sinds de vorige meting toe; een titel die opnieuw begint, begint ook hier opnieuw. */
function volgende(vorige: Verloop | undefined, meting: Meting): Verloop {
  const seconden = vorige ? (meting.meting - vorige.meting.meting) / 1000 : 0
  if (vorige && seconden === 0) return vorige
  const punten: Record<string, Punt[]> = {}
  for (const s of meting.streams) {
    const oud = vorige?.meting.streams.find((v) => v.id === s.id && v.begin === s.begin)
    punten[s.id] = oud && seconden > 0
      ? metPunt(vorige!.punten[s.id] ?? [], {
          tijd: Date.now(),
          download: (s.ontvangen - oud.ontvangen) / seconden / 1_000_000,
          upload: (s.verzonden - oud.verzonden) / seconden / 1_000_000,
        })
      : []
  }
  return { meting, punten }
}

/** Welke titels nu worden afgespeeld, elk met een eigen grafiek van download en upload. */
export default function LiveStreams() {
  const cache = useQueryClient()
  const { data, isError } = useQuery({
    queryKey,
    refetchInterval: 2000,
    retry: false,
    queryFn: async ({ signal }) => {
      const meting = await haal<Meting>('/api/verbruik/streams', { signal })
      return volgende(cache.getQueryData<Verloop>(queryKey), meting)
    },
  })

  if (isError) return <p className="text-muted mb-0">{vertaalTaal('streams.fout')}</p>
  if (!data) return <p className="text-muted mb-0">{vertaalTaal('auto.verkeer_meten_49f0d342')}</p>
  if (!data.meting.streams.length) return <p className="text-muted mb-0">{vertaalTaal('streams.leeg')}</p>
  return <ul className="list-unstyled mb-0">
    {data.meting.streams.map((s) => {
      const punten = data.punten[s.id] ?? []
      const nu = punten.at(-1)
      return <li key={s.id} className="mb-3">
        <div className="d-flex flex-wrap justify-content-between gap-2">
          <a className="fw-bold text-break" href={`#/nzb/${encodeURIComponent(s.id)}`}>{s.titel || vertaalTaal('streams.onbekend')}</a>
          {nu && <span className="d-flex gap-3 text-nowrap">
            <span className="text-success-emphasis">{vertaalTaal('auto.download_6fa7202e')} {mb(nu.download)}</span>
            <span className="text-primary-emphasis">{vertaalTaal('auto.upload_c66a2435')} {mb(nu.upload)}</span>
          </span>}
        </div>
        {nu ? <ApexChartClient type="area" height={160} width="100%" series={reeksen(punten)} getOptions={opties} />
          : <p className="text-muted mb-0">{vertaalTaal('auto.verkeer_meten_49f0d342')}</p>}
      </li>
    })}
  </ul>
}
