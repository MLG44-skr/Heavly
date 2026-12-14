import type { DrinkType } from '../lib/types'

export const PRESETS: { type: DrinkType; label: string; emoji: string; volume: number; abv: number }[] = [
  { type: 'beer', label: 'Piwo', emoji: '🍺', volume: 500, abv: 5 },
  { type: 'wine', label: 'Wino', emoji: '🍷', volume: 150, abv: 12.5 },
  { type: 'cocktail', label: 'Drink', emoji: '🍹', volume: 200, abv: 12 },
  { type: 'shot', label: 'Shot', emoji: '🥃', volume: 40, abv: 40 },
  { type: 'cider', label: 'Cydr', emoji: '🍏', volume: 500, abv: 4.5 },
  { type: 'other', label: 'Inne', emoji: '🥂', volume: 330, abv: 5 },
]
export const TYPE_META = Object.fromEntries(PRESETS.map((p) => [p.type, p])) as Record<DrinkType, (typeof PRESETS)[number]>
