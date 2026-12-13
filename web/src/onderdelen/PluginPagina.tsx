import { useQuery } from '@tanstack/react-query'
import { Navigate } from 'react-router'
import { Spinner } from 'react-bootstrap'
import PageMeta from '@/components/PageMeta'

/** Toont de eigen pagina van een plugin; zonder draaiende plugin bestaat de route niet. */
export default function PluginPagina({ id, titel }: { id: string; titel: string }) {
  const plugin = useQuery({
    queryKey: ['plugin-beschikbaar', id],
    queryFn: async () => (await fetch(`/api/plugin/${id}/beschikbaar`)).ok,
    staleTime: 30_000,
    retry: false,
  })

  if (plugin.isPending) return <div className="content-wrapper"><Spinner animation="border" role="status" /></div>
  if (plugin.data !== true) return <Navigate to="/404" replace />
  return (
    <div className="content-wrapper d-flex flex-column" style={{ minHeight: '80vh' }}>
      <PageMeta title={titel} />
      <iframe title={titel} src={`/api/plugin/${id}/`} className="flex-grow-1 border-0" />
    </div>
  )
}
