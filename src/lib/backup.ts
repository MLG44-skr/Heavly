import type { DrinkType, Session } from './types'

export const BACKUP_VERSION = 1
const TYPES: DrinkType[] = ['beer', 'wine', 'cocktail', 'shot', 'cider', 'other']

export interface BackupDrink { name: string | null; type: DrinkType; volume_ml: number; abv: number; qty: number; price: number | null; note: string | null; barcode: string | null; consumed_at: string }
export interface BackupSession { title: string; started_at: string; ended_at: string | null; drinks: BackupDrink[] }
export interface Backup { app: 'heavly'; version: number; exported_at: string; sessions: BackupSession[] }

export function makeBackup(sessions: Session[]): Backup {
  return {
    app: 'heavly', version: BACKUP_VERSION, exported_at: new Date().toISOString(),
    sessions: sessions.map((s) => ({
      title: s.title, started_at: s.started_at, ended_at: s.ended_at,
      drinks: s.drinks.map((d) => ({ name: d.name, type: d.type, volume_ml: Number(d.volume_ml), abv: Number(d.abv), qty: d.qty, price: d.price == null ? null : Number(d.price), note: d.note, barcode: d.barcode, consumed_at: d.consumed_at })),
    })),
  }
}

const isDate = (v: unknown): v is string => typeof v === 'string' && !Number.isNaN(Date.parse(v))
const num = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max

/** Waliduje plik z kopii: złe wpisy są odrzucane (nie wchodzą do bazy), reszta przechodzi. */
export function parseBackup(text: string): { sessions: BackupSession[]; skipped: number } {
  let raw: unknown
  try { raw = JSON.parse(text) } catch { throw new Error('To nie jest poprawny plik JSON') }
  const b = raw as Partial<Backup>
  if (b?.app !== 'heavly' || !Array.isArray(b.sessions)) throw new Error('To nie jest kopia z Heavly')
  let skipped = 0
  const sessions: BackupSession[] = []
  for (const s of b.sessions) {
    if (!s || !isDate(s.started_at) || (s.ended_at != null && !isDate(s.ended_at)) || !Array.isArray(s.drinks)) { skipped++; continue }
    const drinks: BackupDrink[] = []
    for (const d of s.drinks) {
      if (!d || !isDate(d.consumed_at) || !num(d.volume_ml, 1, 5000) || !num(d.abv, 0, 96) || !num(d.qty, 1, 50) || !TYPES.includes(d.type)) { skipped++; continue }
      drinks.push({ name: d.name ? String(d.name).slice(0, 80) : null, type: d.type, volume_ml: d.volume_ml, abv: d.abv, qty: Math.round(d.qty), price: d.price != null && num(d.price, 0, 100000) ? d.price : null, note: d.note ? String(d.note).slice(0, 200) : null, barcode: d.barcode ? String(d.barcode).slice(0, 32) : null, consumed_at: d.consumed_at })
    }
    // zakończenie zawsze po starcie; aktywna sesja z kopii jest zamykana, żeby nie kolidować z bieżącą
    const start = new Date(s.started_at).getTime()
    const endRaw = s.ended_at ? new Date(s.ended_at).getTime() : start + 3_600_000
    sessions.push({ title: String(s.title || 'Melanż').slice(0, 80), started_at: new Date(start).toISOString(), ended_at: new Date(Math.max(endRaw, start)).toISOString(), drinks })
  }
  return { sessions, skipped }
}

/** Sesje, których jeszcze nie ma (ten sam start co do sekundy + tytuł). */
export function newSessionsOnly(incoming: BackupSession[], existing: Session[]) {
  const key = (title: string, start: string) => `${title}|${Math.floor(new Date(start).getTime() / 1000)}`
  const have = new Set(existing.map((s) => key(s.title, s.started_at)))
  return incoming.filter((s) => !have.has(key(s.title, s.started_at)))
}
