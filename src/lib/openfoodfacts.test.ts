import { describe, expect, it } from 'vitest'
import { guessType, parseVolumeMl } from './openfoodfacts'

describe('OpenFoodFacts parsery', () => {
  it('ml / cl / l / przecinek', () => {
    expect(parseVolumeMl('500 ml')).toBe(500)
    expect(parseVolumeMl('33 cl')).toBe(330)
    expect(parseVolumeMl('0,5 l')).toBe(500)
    expect(parseVolumeMl('1.5L')).toBe(1500)
  })
  it('multipack bierze pojedynczą sztukę', () => expect(parseVolumeMl('6 x 0,5 l')).toBe(500))
  it('brak danych', () => {
    expect(parseVolumeMl(null)).toBeNull()
    expect(parseVolumeMl('330 g')).toBeNull()
  })
  it('typ', () => {
    expect(guessType(['en:beers'], 'Tyskie')).toBe('beer')
    expect(guessType([], 'Dziki Cydr')).toBe('cider')
    expect(guessType(['en:vodkas'], '')).toBe('shot')
  })
})
