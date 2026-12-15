import { describe, expect, it } from 'vitest'
import { parsePartyCode } from './partyLink'

describe('parsePartyCode', () => {
  it('czyta kod z linku QR', () => {
    expect(parsePartyCode('https://mlg44-skr.github.io/Heavly/join/A1b2C3')).toBe('a1b2c3')
    expect(parsePartyCode('https://x.pl/join/abc123?utm=1')).toBe('abc123')
  })
  it('przyjmuje sam kod', () => expect(parsePartyCode('  a1b2c3 ')).toBe('a1b2c3'))
  it('odrzuca śmieci', () => {
    expect(parsePartyCode('https://google.com')).toBeNull()
    expect(parsePartyCode('ab')).toBeNull()
  })
})
