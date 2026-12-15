import type { Session } from './types'
import { TYPE_LABEL } from './typeLabels'
import { drinkTotals, sessionEnd, sessionTotals } from './stats'
import { localDateStr, longestDrinkStreak } from './dates'
import { simulate, unitsToGrams, type BodyStats } from './alcohol'

export interface Wrapped {
  kind: 'session' | 'year'
  title: string
  subtitle: string
  big: { value: string; label: string }
  rows: { label: string; value: string }[]
  fun: string
}

const pl = (n: number, one: string, few: string, many: string) =>
  n === 1 ? one : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? few : many
const G = (u: number) => String(Math.round(unitsToGrams(u)))
const zl = (n: number) => `${Math.round(n)} zł`
const dur = (ms: number) => { const m = Math.round(ms / 60_000); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ''}`.trim() }

/** "Ile piw to by było" – żeby liczby coś mówiły. */
const funLine = (units: number) => {
  const beers = Math.round(units / 2.5) // 0,5 l piwa 5% = 2,5 j.
  return beers < 1 ? 'Spokojna sprawa.' : `To ok. ${beers} ${pl(beers, 'piwo', 'piwa', 'piw')} (0,5 l).`
}

export function sessionWrapped(s: Session, body: BodyStats | null): Wrapped {
  const t = sessionTotals(s)
  const end = sessionEnd(s)
  const peak = body ? simulate(s.drinks, body, end).peak : null
  const byType = new Map<string, number>()
  for (const d of s.drinks) byType.set(d.type, (byType.get(d.type) ?? 0) + d.qty)
  const top = [...byType.entries()].sort((a, b) => b[1] - a[1])[0]
  const rows = [
    { label: 'Czas', value: dur(end - new Date(s.started_at).getTime()) },
    { label: 'Drinki', value: String(t.count) },
    { label: 'Kalorie', value: `${Math.round(t.kcal)} kcal` },
  ]
  if (peak != null) rows.push({ label: 'Szczyt', value: `${peak.toFixed(2).replace('.', ',')}‰` })
  if (t.spent > 0) rows.push({ label: 'Wydane', value: zl(t.spent) })
  if (top) rows.push({ label: 'Hit wieczoru', value: TYPE_LABEL[top[0]] ?? top[0] })
  return {
    kind: 'session', title: s.title,
    subtitle: new Date(s.started_at).toLocaleDateString('pl-PL', { weekday: 'long', day: 'numeric', month: 'long' }),
    big: { value: G(t.units), label: 'czystego alkoholu (g)' }, rows, fun: funLine(t.units),
  }
}

export function yearWrapped(sessions: Session[], year: number): Wrapped | null {
  const ys = sessions.filter((s) => new Date(s.started_at).getFullYear() === year && s.drinks.length)
  if (!ys.length) return null
  let units = 0, spent = 0, kcal = 0, count = 0
  const days = new Set<string>(); const wd = new Array(7).fill(0); const byType = new Map<string, number>()
  let bestU = -1
  for (const s of ys) {
    const t = sessionTotals(s); units += t.units; spent += t.spent; kcal += t.kcal; count += t.count
    if (t.units > bestU) bestU = t.units
    days.add(localDateStr(s.started_at)); wd[(new Date(s.started_at).getDay() + 6) % 7] += t.units
    for (const d of s.drinks) byType.set(d.type, (byType.get(d.type) ?? 0) + drinkTotals(d).units)
  }
  const top = [...byType.entries()].sort((a, b) => b[1] - a[1])[0]
  const names = ['poniedziałki', 'wtorki', 'środy', 'czwartki', 'piątki', 'soboty', 'niedziele']
  const rows = [
    { label: 'Melanże', value: String(ys.length) },
    { label: 'Dni z alkoholem', value: String(days.size) },
    { label: 'Najdłuższy streak', value: `${longestDrinkStreak(days)} ${pl(longestDrinkStreak(days), 'dzień', 'dni', 'dni')}` },
    { label: 'Rekordowy melanż', value: `${G(bestU)} g` },
    { label: 'Najczęściej', value: names[wd.indexOf(Math.max(...wd))] },
    { label: 'Hit roku', value: top ? (TYPE_LABEL[top[0]] ?? top[0]) : '-' },
    { label: 'Kalorie', value: `${Math.round(kcal)} kcal` },
  ]
  if (spent > 0) rows.push({ label: 'Wydane', value: zl(spent) })
  return { kind: 'year', title: `Heavly ${year}`, subtitle: 'Twój rok w liczbach', big: { value: G(units), label: 'g czystego alkoholu w tym roku' }, rows, fun: funLine(units) }
}

/** Rysuje kartę 1080×1920 (format relacji) na canvasie. */
export function drawWrapped(w: Wrapped, avatar?: HTMLImageElement | null): HTMLCanvasElement {
  const W = 1080, H = 1920
  const c = document.createElement('canvas'); c.width = W; c.height = H
  const x = c.getContext('2d')!
  const bg = x.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#15151f'); bg.addColorStop(1, '#07070b')
  x.fillStyle = bg; x.fillRect(0, 0, W, H)
  const glow = x.createRadialGradient(W * 0.85, 120, 0, W * 0.85, 120, 900); glow.addColorStop(0, 'rgba(245,184,75,.35)'); glow.addColorStop(1, 'rgba(245,184,75,0)')
  x.fillStyle = glow; x.fillRect(0, 0, W, H)
  const glow2 = x.createRadialGradient(0, 1500, 0, 0, 1500, 800); glow2.addColorStop(0, 'rgba(120,90,255,.25)'); glow2.addColorStop(1, 'rgba(120,90,255,0)')
  x.fillStyle = glow2; x.fillRect(0, 0, W, H)

  x.textAlign = 'center'
  const gold = x.createLinearGradient(0, 0, W, 0); gold.addColorStop(0, '#ffd98f'); gold.addColorStop(1, '#e8962a')
  x.fillStyle = gold; x.font = '700 56px "Space Grotesk", Inter, sans-serif'; x.fillText('HEAVLY', W / 2, 140)
  if (avatar) { x.save(); x.beginPath(); x.arc(W / 2, 260, 56, 0, 7); x.clip(); x.drawImage(avatar, W / 2 - 56, 204, 112, 112); x.restore() }

  x.fillStyle = '#ffffff'; x.font = '700 76px "Space Grotesk", Inter, sans-serif'
  const title = w.title.length > 22 ? w.title.slice(0, 21) + '…' : w.title
  x.fillText(title, W / 2, 440)
  x.fillStyle = '#8d8da3'; x.font = '400 40px Inter, sans-serif'; x.fillText(w.subtitle, W / 2, 506)

  x.fillStyle = gold; x.font = '700 300px "Space Grotesk", Inter, sans-serif'; x.fillText(w.big.value, W / 2, 800)
  x.fillStyle = '#b8b8c8'; x.font = '500 44px Inter, sans-serif'; x.fillText(w.big.label, W / 2, 925)

  let y = 1050
  for (const r of w.rows.slice(0, 8)) {
    x.fillStyle = 'rgba(255,255,255,.06)'; x.beginPath(); x.roundRect(90, y - 62, W - 180, 92, 28); x.fill()
    x.textAlign = 'left'; x.fillStyle = '#8d8da3'; x.font = '500 38px Inter, sans-serif'; x.fillText(r.label, 130, y)
    x.textAlign = 'right'; x.fillStyle = '#ffffff'; x.font = '700 42px "Space Grotesk", Inter, sans-serif'; x.fillText(r.value, W - 130, y)
    y += 104
  }
  x.textAlign = 'center'; x.fillStyle = '#ffd98f'; x.font = '500 42px Inter, sans-serif'; x.fillText(w.fun, W / 2, 1810)
  x.fillStyle = '#5a5a70'; x.font = '400 30px Inter, sans-serif'; x.fillText('Pij z głową 💧', W / 2, 1865)
  return c
}
