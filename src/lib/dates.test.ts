import { describe, expect, it } from 'vitest'
import { addDays, localDateStr, longestSoberStreak, soberStreak } from './dates'

describe('daty lokalne', () => {
  it('localDateStr używa czasu lokalnego, nie UTC', () => {
    expect(localDateStr(new Date(2026, 0, 5, 0, 30))).toBe('2026-01-05')
    expect(localDateStr(new Date(2026, 0, 5, 23, 59))).toBe('2026-01-05')
  })
  it('addDays przez zmianę miesiąca i roku', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })
})

describe('streak', () => {
  const first = '2026-01-01'
  it('dziś picie → 0', () => expect(soberStreak(new Set(['2026-01-10']), '2026-01-10', first)).toBe(0))
  it('liczy dni od ostatniego picia', () => expect(soberStreak(new Set(['2026-01-05']), '2026-01-10', first)).toBe(5))
  it('bez picia: od założenia konta', () => expect(soberStreak(new Set(), '2026-01-10', first)).toBe(10))
  it('rekord uwzględnia środek i końcówkę', () => {
    const d = new Set(['2026-01-03', '2026-01-12'])
    expect(longestSoberStreak(d, '2026-01-14', first)).toBe(8) // 4–11
  })
  it('rekord ≥ obecny streak', () => {
    expect(longestSoberStreak(new Set(['2026-01-02']), '2026-01-20', first)).toBe(18)
  })
})
