import { describe, expect, it } from 'vitest'
import { alcoholKcal, alcoholUnits, bacLevel, calcBAC, gramsOfAlcohol, hoursToSober, unitsInLastHour } from './alcohol'

const body = { weightKg: 80, sex: 'male' as const }
const t0 = new Date('2026-01-01T20:00:00').getTime()
const H = 3_600_000
const beer = (at: number, qty = 1) => ({ volume_ml: 500, abv: 5, qty, consumed_at: at })

describe('alkohol', () => {
  it('gramy: 500 ml 5% ≈ 19,7 g', () => expect(gramsOfAlcohol(500, 5)).toBeCloseTo(19.725, 2))
  it('jednostki: ml × % / 1000', () => expect(alcoholUnits(500, 5)).toBe(2.5))
  it('kcal: g × 7', () => expect(alcoholKcal(500, 5)).toBeCloseTo(138.075, 2))
  it('stepper qty mnoży', () => expect(gramsOfAlcohol(500, 5, 3)).toBeCloseTo(59.175, 2))
})

describe('promile (Widmark)', () => {
  it('0 przed pierwszym drinkiem', () => expect(calcBAC([beer(t0)], body, t0 - H)).toBe(0))
  it('jedno piwo, 80 kg M ≈ 0,36‰', () => expect(calcBAC([beer(t0)], body, t0)).toBeCloseTo(0.363, 2))
  it('kobieta ma wyższy wynik niż mężczyzna przy tej samej wadze', () => {
    expect(calcBAC([beer(t0)], { weightKg: 80, sex: 'female' }, t0)).toBeGreaterThan(calcBAC([beer(t0)], body, t0))
  })
  it('eliminacja 0,15‰/h', () => {
    const a = calcBAC([beer(t0)], body, t0)
    expect(calcBAC([beer(t0)], body, t0 + H)).toBeCloseTo(a - 0.15, 5)
  })
  it('nie schodzi poniżej 0', () => expect(calcBAC([beer(t0)], body, t0 + 24 * H)).toBe(0))
  it('wspólna wątroba: drink po długiej przerwie nie dziedziczy starego poziomu', () => {
    expect(calcBAC([beer(t0), beer(t0 + 10 * H)], body, t0 + 10 * H)).toBeCloseTo(calcBAC([beer(t0)], body, t0), 5)
  })
  it('kumulacja bez przerwy', () => {
    expect(calcBAC([beer(t0, 3)], body, t0)).toBeCloseTo(calcBAC([beer(t0), beer(t0), beer(t0)], body, t0), 5)
  })
  it('czas do trzeźwości', () => expect(hoursToSober(0.3)).toBeCloseTo(2, 5))
  it('progi kolorów', () => {
    expect(bacLevel(0.19)).toBe('ok')
    expect(bacLevel(0.2)).toBe('warn')
    expect(bacLevel(0.49)).toBe('warn')
    expect(bacLevel(0.5)).toBe('danger')
  })
})

describe('tempo picia', () => {
  it('liczy tylko ostatnią godzinę', () => {
    const now = t0 + 3 * H
    expect(unitsInLastHour([beer(t0), beer(now - 30 * 60_000, 2)], now)).toBe(5)
  })
  it('ignoruje przyszłe drinki', () => expect(unitsInLastHour([beer(t0 + H)], t0)).toBe(0))
})
