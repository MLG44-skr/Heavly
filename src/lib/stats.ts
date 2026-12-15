import { alcoholKcal, alcoholUnits, gramsOfAlcohol, unitsToGrams } from './alcohol'
import { addDays, localDateStr } from './dates'
import type { Drink, Session } from './types'

export const drinkTotals = (d: Pick<Drink, 'volume_ml' | 'abv' | 'qty' | 'price'>) => ({
  units: alcoholUnits(d.volume_ml, d.abv, d.qty),
  kcal: alcoholKcal(d.volume_ml, d.abv, d.qty),
  grams: gramsOfAlcohol(d.volume_ml, d.abv, d.qty),
  spent: (d.price ?? 0) * d.qty,
  count: d.qty,
})

export function sessionTotals(s: Session) {
  return s.drinks.reduce(
    (a, d) => { const t = drinkTotals(d); return { units: a.units + t.units, kcal: a.kcal + t.kcal, grams: a.grams + t.grams, spent: a.spent + t.spent, count: a.count + t.count } },
    { units: 0, kcal: 0, grams: 0, spent: 0, count: 0 },
  )
}

export const sessionEnd = (s: Session, now = Date.now()) => (s.ended_at ? new Date(s.ended_at).getTime() : now)

/** Dni (YYYY-MM-DD) → jednostki. Drinki liczą się do dnia startu sesji (melanż przez północ). */
export function unitsByDay(sessions: Session[]) {
  const m = new Map<string, number>()
  for (const s of sessions) {
    const day = localDateStr(s.started_at)
    m.set(day, (m.get(day) ?? 0) + sessionTotals(s).units)
  }
  return m
}

export function lastNDays(n: number, today = localDateStr(new Date())) {
  return Array.from({ length: n }, (_, i) => addDays(today, i - (n - 1)))
}

export function typeRanking(sessions: Session[]) {
  const m = new Map<string, number>()
  for (const s of sessions) for (const d of s.drinks) m.set(d.type, (m.get(d.type) ?? 0) + d.qty)
  return [...m.entries()].sort((a, b) => b[1] - a[1])
}

/** Czysty alkohol w gramach, od 1 kg w kilogramach: "84 g", "1,2 kg". */
export const fmtG = (units: number) => { const g = unitsToGrams(units); return g >= 1000 ? `${(g / 1000).toFixed(1).replace('.', ',')} kg` : `${Math.round(g)} g` }
export const fmt = (n: number, dp = 1) => n.toFixed(dp).replace('.', ',')
export const money = (n: number) => `${(Number.isInteger(n) || n >= 100 ? n.toFixed(0) : n.toFixed(2)).replace('.', ',')} zł`

export function sessionsToCsv(sessions: Session[]) {
  const esc = (v: unknown) => `"${String(v ?? '').replace(/"/g, '""')}"`
  const rows = [['sesja', 'start', 'koniec', 'czas_drinka', 'nazwa', 'typ', 'ml', 'abv', 'ilosc', 'cena', 'alkohol_g', 'kcal', 'notatka']]
  for (const s of sessions) for (const d of s.drinks) {
    const t = drinkTotals(d)
    rows.push([s.title, s.started_at, s.ended_at ?? '', d.consumed_at, d.name ?? '', d.type, String(d.volume_ml), String(d.abv), String(d.qty), String(d.price ?? ''), unitsToGrams(t.units).toFixed(1), t.kcal.toFixed(0), d.note ?? ''])
  }
  return '﻿' + rows.map((r) => r.map(esc).join(',')).join('\n')
}
