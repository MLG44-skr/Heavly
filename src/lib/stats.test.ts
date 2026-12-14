import { describe, expect, it } from 'vitest'
import { sessionsToCsv, sessionTotals, unitsByDay } from './stats'
import type { Session } from './types'

const s = (start: string, drinks: Partial<Session['drinks'][number]>[]): Session => ({
  id: start, user_id: 'u', title: 'T', started_at: start, ended_at: null,
  drinks: drinks.map((d, i) => ({ id: String(i), session_id: 'x', user_id: 'u', name: null, type: 'beer', volume_ml: 500, abv: 5, qty: 1, price: null, note: null, barcode: null, consumed_at: start, ...d })),
})

describe('statystyki', () => {
  it('sumy sesji', () => {
    const t = sessionTotals(s('2026-01-01T20:00:00', [{ qty: 2, price: 10 }, { type: 'shot', volume_ml: 40, abv: 40 }]))
    expect(t.count).toBe(3)
    expect(t.units).toBeCloseTo(2 * 2.5 + 1.6, 5)
    expect(t.spent).toBe(20)
  })
  it('melanż przez północ liczy się do dnia startu', () => {
    const sess = s(new Date(2026, 0, 3, 22, 0).toISOString(), [{ consumed_at: new Date(2026, 0, 4, 1, 0).toISOString() }])
    expect([...unitsByDay([sess]).keys()]).toEqual(['2026-01-03'])
  })
  it('csv escapuje cudzysłowy', () => {
    expect(sessionsToCsv([s('2026-01-01T20:00:00', [{ name: 'Piwo "x"' }])])).toContain('"Piwo ""x"""')
  })
})
