import { describe, expect, it } from 'vitest'
import { computeBadges } from './badges'
import type { Session } from './types'

const sess = (over: Partial<Session['drinks'][number]> = {}, start = '2026-01-01T20:00:00Z', end: string | null = '2026-01-01T23:00:00Z'): Session => ({
  id: start + Math.random(), user_id: 'u', title: 'T', started_at: start, ended_at: end,
  drinks: [{ id: 'd', session_id: 's', user_id: 'u', name: null, type: 'beer', volume_ml: 500, abv: 5, qty: 1, price: null, note: null, barcode: null, consumed_at: start, ...over }],
})
const get = (id: string, ctx: Parameters<typeof computeBadges>[0]) => computeBadges(ctx).find((b) => b.id === id)!

describe('odznaki', () => {
  it('nic na start', () => expect(computeBadges({ sessions: [], drinkRecord: 0, soberRecord: 0 }).every((b) => !b.earned)).toBe(true))
  it('pierwszy melanż', () => expect(get('first', { sessions: [sess()], drinkRecord: 1, soberRecord: 0 }).earned).toBe(true))
  it('skaner po kodzie kreskowym', () => expect(get('scanner', { sessions: [sess({ barcode: '5900' })], drinkRecord: 1, soberRecord: 0 }).earned).toBe(true))
  it('maraton 8 h', () => expect(get('marathon', { sessions: [sess({}, '2026-01-01T20:00:00Z', '2026-01-02T05:00:00Z')], drinkRecord: 1, soberRecord: 0 }).earned).toBe(true))
  it('seria 7 z rekordu', () => expect(get('streak7', { sessions: [], drinkRecord: 7, soberRecord: 0 }).earned).toBe(true))
  it('czysty miesiąc z rekordu trzeźwości', () => expect(get('sober30', { sessions: [], drinkRecord: 0, soberRecord: 30 }).earned).toBe(true))
  it('postęp przy niezdobytej', () => expect(get('regular', { sessions: [sess()], drinkRecord: 1, soberRecord: 0 }).progress).toBe('1/10'))
  it('setka jednostek', () => expect(get('hundred', { sessions: [sess({ qty: 40 })], drinkRecord: 1, soberRecord: 0 }).earned).toBe(true))
})
