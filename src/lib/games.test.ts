import { describe, expect, it } from 'vitest'
import { MAX_SIPS, makeDeck, pickPlayer, shuffle, sipsLabel, spinWheel } from './games'
import { DARE, NEVER, TRUTH, WHEEL_EXTRAS, WHO } from '../games/data'

const seeded = (seed = 1) => () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646 }

describe('talia', () => {
  it('pokazuje każdą kartę dokładnie raz przed tasowaniem od nowa', () => {
    const d = makeDeck(NEVER, seeded(3))
    const seen = Array.from({ length: NEVER.length }, () => d.next())
    expect(new Set(seen).size).toBe(NEVER.length)
  })
  it('nie powtarza tej samej karty dwa razy z rzędu na styku talii', () => {
    const d = makeDeck(['a', 'b', 'c'], seeded(7))
    const out = Array.from({ length: 60 }, () => d.next())
    for (let i = 1; i < out.length; i++) expect(out[i]).not.toBe(out[i - 1])
  })
  it('shuffle nie gubi elementów', () => expect(shuffle([1, 2, 3, 4, 5], seeded(2)).sort()).toEqual([1, 2, 3, 4, 5]))
})

describe('odmiana i losowanie', () => {
  it('łyk / łyki / łyków', () => {
    expect(sipsLabel(1)).toBe('1 łyk')
    expect(sipsLabel(2)).toBe('2 łyki')
    expect(sipsLabel(3)).toBe('3 łyki')
    expect(sipsLabel(5)).toBe('5 łyków')
  })
  it('tryb woda dopisuje, czym można zastąpić', () => expect(sipsLabel(2, true)).toBe('2 łyki wody lub soku'))
  it('gracz nie wypada dwa razy z rzędu', () => {
    const r = seeded(11)
    let prev: string | null = null
    for (let i = 0; i < 200; i++) { const p = pickPlayer(['A', 'B', 'C'], prev, r); expect(p).not.toBe(prev); prev = p }
  })
  it('jeden gracz zawsze wypada on sam', () => expect(pickPlayer(['A'], 'A')).toBe('A'))
  it('ruletka: kara nigdy większa niż limit, a zdarzenia grupowe mają tekst', () => {
    const r = seeded(5)
    for (let i = 0; i < 500; i++) {
      const { event, player } = spinWheel(['A', 'B'], null, r)
      if (event.kind === 'player') { expect(event.sips).toBeGreaterThanOrEqual(1); expect(event.sips).toBeLessThanOrEqual(MAX_SIPS); expect(player).toBeTruthy() }
      else expect(event.text.length).toBeGreaterThan(5)
    }
  })
})

describe('treści', () => {
  it('są wszystkie talie i bez duplikatów', () => {
    for (const deck of [NEVER, WHO, TRUTH, DARE]) { expect(deck.length).toBeGreaterThanOrEqual(15); expect(new Set(deck).size).toBe(deck.length) }
  })
  it('żadna karta nie każe pić "do dna" ani "na raz"', () => {
    const all = [...NEVER, ...WHO, ...TRUTH, ...DARE, ...WHEEL_EXTRAS.map((e) => e.text)].join(' ').toLowerCase()
    expect(all).not.toMatch(/do dna|duszkiem|na raz|na ex|kieliszek wódki/)
  })
})
