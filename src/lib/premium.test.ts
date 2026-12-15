import { describe, expect, it } from 'vitest'
import { hangoverInsight, pendingHangover } from './hangover'
import { sessionWrapped, yearWrapped } from './wrapped'
import type { Session } from './types'

const mk = (id: string, start: string, end: string | null, qty: number, hangover: number | null = null): Session => ({
  id, user_id: 'u', title: id, started_at: start, ended_at: end, hangover,
  drinks: [{ id: id + 'd', session_id: id, user_id: 'u', name: null, type: 'beer', volume_ml: 500, abv: 5, qty, price: 10, note: null, barcode: null, consumed_at: start }],
})

describe('hangover', () => {
  it('insight dopiero od 3 ocen', () => {
    expect(hangoverInsight([mk('a', '2026-01-01T20:00:00Z', '2026-01-02T01:00:00Z', 2, 1)])).toBeNull()
  })
  it('wylicza bezpieczny poziom i średnią z kacem', () => {
    const r = hangoverInsight([mk('a', '2026-01-01T20:00:00Z', '2026-01-02T01:00:00Z', 2, 1), mk('b', '2026-01-08T20:00:00Z', '2026-01-09T01:00:00Z', 4, 2), mk('c', '2026-01-15T20:00:00Z', '2026-01-16T01:00:00Z', 8, 5)])!
    expect(r.okUnits).toBe(10) // 4 × 2,5 j.
    expect(r.badUnits).toBe(20)
    expect(r.rated).toBe(3)
  })
  it('karta "dzień po" tylko dla świeżych, nieocenionych', () => {
    const now = new Date('2026-03-02T10:00:00Z').getTime()
    const fresh = mk('f', '2026-03-01T20:00:00Z', '2026-03-02T02:00:00Z', 3)
    const old = mk('o', '2026-02-20T20:00:00Z', '2026-02-21T02:00:00Z', 3)
    const rated = mk('r', '2026-03-01T18:00:00Z', '2026-03-02T01:00:00Z', 3, 2)
    expect(pendingHangover([old, rated, fresh], now)?.id).toBe('f')
    expect(pendingHangover([old, rated], now)).toBeNull()
  })
})

describe('wrapped', () => {
  it('podsumowanie sesji', () => {
    const w = sessionWrapped(mk('s', '2026-05-01T20:00:00Z', '2026-05-02T00:00:00Z', 4), null)
    expect(w.big.value).toBe('79')
    expect(w.rows.find((r) => r.label === 'Drinki')?.value).toBe('4')
    expect(w.rows.find((r) => r.label === 'Czas')?.value).toBe('4 h')
  })
  it('rok: sumy i rekord', () => {
    const w = yearWrapped([mk('a', '2026-01-03T20:00:00Z', '2026-01-04T01:00:00Z', 2), mk('b', '2026-02-03T20:00:00Z', '2026-02-04T01:00:00Z', 6), mk('c', '2025-02-03T20:00:00Z', null, 9)], 2026)!
    expect(w.big.value).toBe('158')
    expect(w.rows.find((r) => r.label === 'Melanże')?.value).toBe('2')
    expect(w.rows.find((r) => r.label === 'Rekordowy melanż')?.value).toBe('118 g')
    expect(yearWrapped([], 2026)).toBeNull()
  })
})

import { fmtG } from './stats'
describe('gramy czystego alkoholu', () => {
  it('piwo 0,5 l 5% to ok. 20 g', () => expect(fmtG(2.5)).toBe('20 g'))
  it('od 1 kg pokazuje kilogramy', () => expect(fmtG(130)).toBe('1,0 kg'))
})
