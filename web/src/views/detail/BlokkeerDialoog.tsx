// Vraagt bevestiging en een reden voordat een spotter wordt geblokkeerd.
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Alert, Button, Form, Modal } from 'react-bootstrap'
import { api } from '@/api/client'
import type { Blokkade } from './gedeeld'

type Props = { id: string; blokkade: Blokkade | null; setBlokkade: (doel: Blokkade | null) => void }

export default function BlokkeerDialoog({ id, blokkade, setBlokkade }: Props) {
  const navigeer = useNavigate()
  const cache = useQueryClient()
  const [reden, setReden] = useState('')
  const blokkeren = useMutation({
    mutationFn: (doel: Blokkade) => api.spotterBlokkeren({ spotterId: doel.spotterId, poster: doel.poster, ...(reden.trim() ? { reden: reden.trim() } : {}) }),
    onSuccess: async (_d, doel) => {
      await cache.invalidateQueries({ queryKey: ['spots'] })
      if (doel.soort === 'spot') void navigeer('/')
      else await cache.invalidateQueries({ queryKey: ['spot-reacties', id] })
      setBlokkade(null)
      setReden('')
    },
  })

  return (
    <Modal show={blokkade !== null} onHide={() => setBlokkade(null)} centered>
      <Modal.Header closeButton><Modal.Title>Spotter blokkeren</Modal.Title></Modal.Header>
      <Modal.Body>
        <p>Alle spots en reacties van {blokkade?.poster} ({blokkade?.spotterId}) verbergen?</p>
        <Form.Label htmlFor="blokkeer-reden">Reden (optioneel)</Form.Label>
        <Form.Control id="blokkeer-reden" value={reden} onChange={(e) => setReden(e.target.value)} />
        {blokkeren.isError && <Alert variant="danger" className="mt-2 mb-0">{blokkeren.error.message || 'Blokkeren mislukt.'}</Alert>}
      </Modal.Body>
      <Modal.Footer>
        <Button variant="secondary" onClick={() => setBlokkade(null)}>Annuleren</Button>
        <Button variant="danger" disabled={blokkeren.isPending} onClick={() => blokkade && blokkeren.mutate(blokkade)}>Blokkeren</Button>
      </Modal.Footer>
    </Modal>
  )
}
