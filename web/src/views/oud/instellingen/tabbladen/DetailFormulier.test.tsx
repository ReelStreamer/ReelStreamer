import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, it } from 'vitest'
import { koekjesOpslag } from '@/helpers/koekje'
import { leesWeergave, WEERGAVE_SLEUTEL } from '@/views/spots/filterState/weergaveInstellingen'
import DetailFormulier from './DetailFormulier'

afterEach(() => {
  cleanup()
  document.cookie = `${WEERGAVE_SLEUTEL}=; Max-Age=0; Path=/`
})

it('behoudt oude voorkeuren en bewaart de detailkeuzes onafhankelijk', () => {
  koekjesOpslag.setItem(WEERGAVE_SLEUTEL, JSON.stringify({ versie: 1, indeling: 'lijst', toonBeschikbaarheid: true }))

  const scherm = render(<DetailFormulier />)
  fireEvent.change(screen.getByLabelText('Open een spot als'), { target: { value: 'modal' } })
  fireEvent.change(screen.getByLabelText('Doorzichtigheid zwarte achtergrond'), { target: { value: '75' } })
  fireEvent.click(screen.getByLabelText('Spotter', { exact: true }))
  fireEvent.click(screen.getByLabelText('Naar mijn media', { exact: true }))
  scherm.unmount()

  render(<DetailFormulier />)
  expect(screen.getByLabelText('Open een spot als')).toHaveValue('modal')
  expect(screen.getByLabelText('Doorzichtigheid zwarte achtergrond')).toHaveValue('75')
  expect(screen.getByLabelText('Spotter', { exact: true })).not.toBeChecked()
  expect(screen.getByLabelText('Blokkeer spotter', { exact: true })).toBeChecked()
  expect(screen.getByLabelText('Naar mijn media', { exact: true })).not.toBeChecked()
  expect(screen.getByLabelText('Usenet-beschikbaarheid tonen')).toBeChecked()
  expect(leesWeergave().indeling).toBe('lijst')
})
