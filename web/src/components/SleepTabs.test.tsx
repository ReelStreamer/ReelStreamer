import { render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import SleepTabs from './SleepTabs'
import { eigenNaam, zetVolgordeGebruiker, zetVolgordeVan } from '@/helpers/volgorde'

afterEach(() => zetVolgordeGebruiker(''))

test('toont de tabbladen in de bewaarde volgorde van deze gebruiker', () => {
  zetVolgordeGebruiker('anna')
  zetVolgordeVan('proef', ['b', 'a'])
  const vanAnna = eigenNaam('proef')

  render(<SleepTabs balk="proef" label="Proef">{['a', 'b', 'c'].map((t) => <a key={t} data-tab={t} href={`#${t}`}>{t}</a>)}</SleepTabs>)

  expect(screen.getAllByRole('link').map((l) => l.textContent)).toEqual(['b', 'a', 'c'])
  zetVolgordeGebruiker('bert')
  expect(eigenNaam('proef')).not.toBe(vanAnna)
})
