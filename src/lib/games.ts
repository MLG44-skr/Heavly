import { WHEEL_EXTRAS, type WheelEvent } from '../games/data'

export type Rng = () => number

export function shuffle<T>(arr: readonly T[], rng: Rng = Math.random): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

/** Talia bez powtórzeń: wszystkie karty raz, potem tasowanie od nowa (bez tej samej karty dwa razy z rzędu). */
export function makeDeck<T>(items: readonly T[], rng: Rng = Math.random) {
  let queue: T[] = []
  let last: T | undefined
  return {
    next(): T {
      if (queue.length === 0) {
        queue = shuffle(items, rng)
        if (items.length > 1 && queue[queue.length - 1] === last) queue.unshift(queue.pop() as T) // nie zaczynaj od ostatnio pokazanej
      }
      last = queue.pop() as T
      return last
    },
    get remaining() { return queue.length },
  }
}

/** Polska odmiana: 1 łyk, 2-4 łyki, 5+ łyków. */
export const sipsLabel = (n: number, soft = false) => {
  const word = n === 1 ? 'łyk' : n >= 2 && n <= 4 ? 'łyki' : 'łyków'
  return soft ? `${n} ${word} wody lub soku` : `${n} ${word}`
}

/** Losowanie w kolejce: nikt nie wypada dwa razy z rzędu, dopóki są inni gracze. */
export function pickPlayer(players: readonly string[], previous: string | null, rng: Rng = Math.random): string {
  const pool = players.length > 1 ? players.filter((p) => p !== previous) : [...players]
  return pool[Math.floor(rng() * pool.length)]
}

/** Ruletka: ok. 75% że pije wskazany gracz (1–3 łyki, najczęściej 1–2), reszta to zdarzenia grupowe. */
export function spinWheel(players: readonly string[], previous: string | null, rng: Rng = Math.random): { event: WheelEvent; player?: string } {
  const r = rng()
  if (r < 0.75 && players.length) {
    const s = rng()
    const sips = s < 0.5 ? 1 : s < 0.85 ? 2 : 3
    return { event: { kind: 'player', sips }, player: pickPlayer(players, previous, rng) }
  }
  return { event: WHEEL_EXTRAS[Math.floor(rng() * WHEEL_EXTRAS.length)] }
}

export const MAX_SIPS = 3
