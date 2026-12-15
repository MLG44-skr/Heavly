import type { Session } from './types'
import { sessionTotals } from './stats'

export const HANGOVER_LABELS = ['', 'Świetnie', 'Dobrze', 'Takie sobie', 'Źle', 'Umieram'] as const
export const HANGOVER_EMOJI = ['', '😎', '🙂', '😐', '🤢', '💀'] as const

export interface HangoverInsight {
  rated: number
  avg: number
  /** największa liczba jednostek, po której było jeszcze "świetnie/dobrze" */
  okUnits: number | null
  /** średnie jednostki melanży z kacem "źle/umieram" */
  badUnits: number | null
}

/** Z ocen kaca wyciąga "Twój bezpieczny poziom". Pokazujemy dopiero od 3 ocen. */
export function hangoverInsight(sessions: Session[]): HangoverInsight | null {
  const rated = sessions.filter((s) => s.hangover != null && s.drinks.length > 0).map((s) => ({ h: s.hangover as number, u: sessionTotals(s).units }))
  if (rated.length < 3) return null
  const ok = rated.filter((r) => r.h <= 2).map((r) => r.u)
  const bad = rated.filter((r) => r.h >= 4).map((r) => r.u)
  return {
    rated: rated.length,
    avg: rated.reduce((a, r) => a + r.h, 0) / rated.length,
    okUnits: ok.length ? Math.max(...ok) : null,
    badUnits: bad.length ? bad.reduce((a, b) => a + b, 0) / bad.length : null,
  }
}

/** Ostatni zakończony melanż bez oceny, z ostatnich 36 h (karta "Dzień po"). */
export function pendingHangover(sessions: Session[], now = Date.now()): Session | null {
  const c = sessions
    .filter((s) => s.ended_at && s.hangover == null && s.drinks.length > 0 && now - new Date(s.ended_at).getTime() < 36 * 3_600_000)
    .sort((a, b) => +new Date(b.ended_at!) - +new Date(a.ended_at!))
  return c[0] ?? null
}
