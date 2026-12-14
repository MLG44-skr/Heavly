/** Wszystko w czasie lokalnym. NIGDY toISOString() – UTC rozjeżdża dni i streak. */
export const localDateStr = (d: Date | string | number): string => {
  const x = new Date(d)
  const m = String(x.getMonth() + 1).padStart(2, '0')
  const day = String(x.getDate()).padStart(2, '0')
  return `${x.getFullYear()}-${m}-${day}`
}

/** numer dnia bez wpływu DST */
const dayNum = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}

export const addDays = (s: string, n: number) => {
  const [y, m, d] = s.split('-').map(Number)
  return localDateStr(new Date(y, m - 1, d + n))
}

/**
 * Dni bez alkoholu od ostatniego dnia z piciem.
 * `drinkDays` – zbiór dni (dzień startu sesji). `firstDay` – dzień założenia konta (dolna granica).
 * Dzień z piciem (także dziś) przerywa serię → 0.
 */
export function soberStreak(drinkDays: Set<string>, today: string, firstDay: string): number {
  let n = 0
  for (let d = today; dayNum(d) >= dayNum(firstDay); d = addDays(d, -1)) {
    if (drinkDays.has(d)) break
    n++
  }
  return n
}

/** Rekord: najdłuższa przerwa między dniami z piciem (łącznie z końcówką do dziś). */
export function longestSoberStreak(drinkDays: Set<string>, today: string, firstDay: string): number {
  const days = [...drinkDays].filter((d) => dayNum(d) >= dayNum(firstDay) && dayNum(d) <= dayNum(today)).sort()
  let best = 0
  let prev = addDays(firstDay, -1)
  for (const d of days) {
    best = Math.max(best, dayNum(d) - dayNum(prev) - 1)
    prev = d
  }
  return Math.max(best, dayNum(today) - dayNum(prev))
}

/**
 * Streak alkoholowy: kolejne dni z piciem. Żyje, jeśli piłeś dziś albo wczoraj
 * (dzisiaj jeszcze się nie skończyło). Dalej: 0.
 */
export function drinkStreak(drinkDays: Set<string>, today: string): number {
  let d = drinkDays.has(today) ? today : addDays(today, -1)
  let n = 0
  while (drinkDays.has(d)) { n++; d = addDays(d, -1) }
  return n
}

export function longestDrinkStreak(drinkDays: Set<string>): number {
  const days = [...drinkDays].sort()
  let best = 0, run = 0
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && dayNum(days[i]) - dayNum(days[i - 1]) === 1 ? run + 1 : 1
    best = Math.max(best, run)
  }
  return best
}

export const formatDuration = (ms: number) => {
  const m = Math.max(0, Math.floor(ms / 60_000))
  const h = Math.floor(m / 60)
  return h ? `${h} h ${String(m % 60).padStart(2, '0')} min` : `${m} min`
}

/** wartość dla <input type="datetime-local"> (czas lokalny) */
export const toLocalInput = (d: Date | string | number) => {
  const x = new Date(d)
  return `${localDateStr(x)}T${String(x.getHours()).padStart(2, '0')}:${String(x.getMinutes()).padStart(2, '0')}`
}
