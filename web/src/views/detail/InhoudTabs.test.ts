import { describe, expect, it } from 'vitest'
import { sorteerTabs } from './InhoudTabs'

const tab = (sleutel: string) => ({ sleutel, icoon: 'file', naam: sleutel })

describe('sorteerTabs', () => {
  it('zet bewaarde tabbladen vooraan en houdt nieuwe in hun eigen volgorde', () => {
    const uit = sorteerTabs([tab('afleveringen'), tab('over'), tab('nfo')], ['over', 'muziek'])

    expect(uit.map((t) => t.sleutel)).toEqual(['over', 'afleveringen', 'nfo'])
  })
})
