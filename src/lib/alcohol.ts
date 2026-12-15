export const ETHANOL_DENSITY = 0.789 // g/ml
export const ELIMINATION_PER_HOUR = 0.15 // ‰/h – średnia, realnie 0,10–0,20
export const KCAL_PER_GRAM = 7
const HOUR = 3_600_000

export type Sex = 'male' | 'female'
export const WIDMARK_R: Record<Sex, number> = { male: 0.68, female: 0.55 }

export interface BodyStats {
  weightKg: number
  sex: Sex
}

export interface DrinkLike {
  volume_ml: number
  abv: number
  qty: number
  consumed_at: string | number | Date
}

export const gramsOfAlcohol = (ml: number, abv: number, qty = 1) =>
  ml * (abv / 100) * ETHANOL_DENSITY * qty

/** Gramy czystego alkoholu w jednej jednostce aplikacji (10 ml etanolu × 0,789 g/ml). */
export const GRAMS_PER_UNIT = 10 * ETHANOL_DENSITY
/** Jednostki → gramy czystego alkoholu (liczba, do obliczeń). */
export const unitsToGrams = (units: number) => units * GRAMS_PER_UNIT

/** Jednostka wg konwencji aplikacji: ml × % / 1000 */
export const alcoholUnits = (ml: number, abv: number, qty = 1) => (ml * abv * qty) / 1000

export const alcoholKcal = (ml: number, abv: number, qty = 1) =>
  gramsOfAlcohol(ml, abv, qty) * KCAL_PER_GRAM

const ts = (d: DrinkLike) => new Date(d.consumed_at).getTime()

/**
 * Widmark z jedną wspólną "wątrobą": eliminacja idzie ciągle z sumy w organizmie,
 * a nie osobno dla każdego drinka (osobne liczenie zawyża eliminację).
 * Absorpcja natychmiastowa → szczyt jest lekko zawyżony (bezpieczniej).
 * Zwraca ‰ w chwili `now`.
 */
export function calcBAC(drinks: DrinkLike[], body: BodyStats, now: number = Date.now()): number {
  return simulate(drinks, body, now).current
}

export function simulate(drinks: DrinkLike[], body: BodyStats, now: number) {
  const r = WIDMARK_R[body.sex]
  const sorted = drinks.filter((d) => ts(d) <= now).sort((a, b) => ts(a) - ts(b))
  let level = 0
  let last = sorted.length ? ts(sorted[0]) : now
  let peak = 0
  for (const d of sorted) {
    const t = ts(d)
    level = Math.max(0, level - (ELIMINATION_PER_HOUR * (t - last)) / HOUR)
    level += gramsOfAlcohol(d.volume_ml, d.abv, d.qty) / (body.weightKg * r)
    peak = Math.max(peak, level)
    last = t
  }
  const current = Math.max(0, level - (ELIMINATION_PER_HOUR * (now - last)) / HOUR)
  return { current, peak }
}

/** Punkty do wykresu: ‰ co `stepMin` minut od pierwszego drinka do `until`. */
export function bacTimeline(drinks: DrinkLike[], body: BodyStats, until: number, stepMin = 10) {
  if (!drinks.length) return []
  const start = Math.min(...drinks.map(ts))
  const pts: { t: number; bac: number }[] = []
  for (let t = start; t <= until; t += stepMin * 60_000) pts.push({ t, bac: calcBAC(drinks, body, t) })
  pts.push({ t: until, bac: calcBAC(drinks, body, until) })
  return pts
}

export const hoursToSober = (bac: number) => bac / ELIMINATION_PER_HOUR

export type BacLevel = 'ok' | 'warn' | 'danger'
export const bacLevel = (bac: number): BacLevel => (bac < 0.2 ? 'ok' : bac < 0.5 ? 'warn' : 'danger')

export const formatBac = (bac: number) => bac.toFixed(2).replace('.', ',')

/** Ile standardowych jednostek wypito w ostatniej godzinie (do ostrzeżenia o tempie). */
export function unitsInLastHour(drinks: DrinkLike[], now: number = Date.now()): number {
  return drinks
    .filter((d) => ts(d) <= now && now - ts(d) <= HOUR)
    .reduce((a, d) => a + alcoholUnits(d.volume_ml, d.abv, d.qty), 0)
}

/** > ok. 4 piw (10 jednostek) w godzinę = bardzo szybkie tempo. */
export const FAST_PACE_UNITS = 6
