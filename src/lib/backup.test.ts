import { describe, expect, it } from 'vitest'
import { makeBackup, newSessionsOnly, parseBackup } from './backup'
import type { Session } from './types'

const sess: Session = {
  id: 's', user_id: 'u', title: 'Urodziny', started_at: '2026-01-01T20:00:00.000Z', ended_at: '2026-01-02T01:00:00.000Z',
  drinks: [{ id: 'd', session_id: 's', user_id: 'u', name: 'Tyskie', type: 'beer', volume_ml: 500, abv: 5, qty: 2, price: 9, note: null, barcode: '5900', consumed_at: '2026-01-01T21:00:00.000Z' }],
}

describe('kopia zapasowa', () => {
  it('eksport → import daje te same dane', () => {
    const { sessions, skipped } = parseBackup(JSON.stringify(makeBackup([sess])))
    expect(skipped).toBe(0)
    expect(sessions[0].drinks[0]).toMatchObject({ name: 'Tyskie', qty: 2, abv: 5, barcode: '5900' })
  })
  it('odrzuca obcy JSON', () => {
    expect(() => parseBackup('{"a":1}')).toThrow('nie jest kopia z Heavly')
    expect(() => parseBackup('nie json')).toThrow('poprawny plik')
  })
  it('pomija złe drinki (abv poza zakresem, zła ilość), resztę wpuszcza', () => {
    const b = makeBackup([sess]); b.sessions[0].drinks.push({ ...b.sessions[0].drinks[0], abv: 500 }, { ...b.sessions[0].drinks[0], qty: 0 })
    const r = parseBackup(JSON.stringify(b))
    expect(r.sessions[0].drinks).toHaveLength(1)
    expect(r.skipped).toBe(2)
  })
  it('aktywna sesja z kopii dostaje zakończenie', () => {
    const b = makeBackup([{ ...sess, ended_at: null }])
    expect(parseBackup(JSON.stringify(b)).sessions[0].ended_at).not.toBeNull()
  })
  it('nie dubluje sesji, które już są', () => {
    const { sessions } = parseBackup(JSON.stringify(makeBackup([sess])))
    expect(newSessionsOnly(sessions, [sess])).toHaveLength(0)
    expect(newSessionsOnly(sessions, [])).toHaveLength(1)
  })
})
