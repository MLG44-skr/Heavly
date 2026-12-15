import { sessionEnd, sessionTotals } from './stats'
import { unitsToGrams } from './alcohol'
import type { Session } from './types'

export interface Badge {
  id: string
  emoji: string
  title: string
  desc: string
  earned: boolean
  progress?: string
}

interface Ctx {
  sessions: Session[]
  drinkRecord: number
  soberRecord: number
}

const HOUR = 3_600_000

export function computeBadges({ sessions, drinkRecord, soberRecord }: Ctx): Badge[] {
  const n = sessions.filter((s) => s.drinks.length).length
  const units = sessions.reduce((a, s) => a + sessionTotals(s).units, 0)
  const drinks = sessions.flatMap((s) => s.drinks)
  const scanned = drinks.some((d) => d.barcode)
  const priced = drinks.filter((d) => d.price != null).length
  const types = new Set(drinks.map((d) => d.type)).size
  const marathon = sessions.some((s) => s.ended_at && sessionEnd(s) - +new Date(s.started_at) >= 8 * HOUR)
  const b = (id: string, emoji: string, title: string, desc: string, earned: boolean, progress?: string): Badge =>
    ({ id, emoji, title, desc, earned, progress: earned ? undefined : progress })
  return [
    b('first', '🎉', 'Pierwszy melanż', 'Zapisz swój pierwszy melanż z drinkiem', n >= 1, `${n}/1`),
    b('regular', '🍻', 'Stały bywalec', '10 melanży w historii', n >= 10, `${n}/10`),
    b('veteran', '🏛️', 'Weteran', '50 melanży w historii', n >= 50, `${n}/50`),
    b('scanner', '📷', 'Skaner', 'Dodaj drinka skanerem kodu kreskowego', scanned),
    b('streak3', '🔥', 'Trzy z rzędu', 'Seria 3 dni z piciem', drinkRecord >= 3, `rekord ${drinkRecord}/3`),
    b('streak7', '🌋', 'Tydzień non stop', 'Seria 7 dni z piciem', drinkRecord >= 7, `rekord ${drinkRecord}/7`),
    b('sober7', '🧘', 'Czysty tydzień', '7 dni bez alkoholu z rzędu', soberRecord >= 7, `rekord ${soberRecord}/7`),
    b('sober30', '🌿', 'Czysty miesiąc', '30 dni bez alkoholu z rzędu', soberRecord >= 30, `rekord ${soberRecord}/30`),
    b('hundred', '💯', 'Setka', '790 g czystego alkoholu łącznie', units >= 100, `${Math.round(unitsToGrams(units))}/790 g`),
    b('marathon', '🌅', 'Do białego rana', 'Melanż trwający 8 godzin lub dłużej', marathon),
    b('accountant', '🧾', 'Księgowy', 'Podaj cenę przy 10 drinkach', priced >= 10, `${priced}/10`),
    b('taster', '🍹', 'Smakosz', 'Pij 5 różnych rodzajów drinków', types >= 5, `${types}/5`),
  ]
}
