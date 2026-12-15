import { describe, expect, it } from 'vitest'
import { isNetworkError } from './net'

describe('isNetworkError', () => {
  it('brak sieci w przeglądarce', () => expect(isNetworkError('cokolwiek', false)).toBe(true))
  it('typowe komunikaty fetch', () => {
    expect(isNetworkError('TypeError: Failed to fetch', true)).toBe(true)
    expect(isNetworkError('Load failed', true)).toBe(true)
  })
  it('odrzucenie przez bazę to nie sieć', () => {
    expect(isNetworkError('new row violates row-level security policy', true)).toBe(false)
    expect(isNetworkError('violates foreign key constraint', true)).toBe(false)
  })
})
