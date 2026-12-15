import { HANGOVER_EMOJI, HANGOVER_LABELS } from '../lib/hangover'
import { buzz } from '../lib/haptics'

/** Ocena "dzień po" 1–5. Po kilku ocenach Heavly pokaże Twój bezpieczny poziom. */
export function HangoverPicker({ value, onPick }: { value?: number | null; onPick: (n: number) => void }) {
  return (
    <div className="flex justify-between gap-1" role="radiogroup" aria-label="Jak się czujesz po melanżu">
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} role="radio" aria-checked={value === n} aria-label={HANGOVER_LABELS[n]} onClick={() => { buzz(10); onPick(n) }}
          className="flex flex-1 flex-col items-center gap-1 rounded-2xl border py-2 transition active:scale-95"
          style={{ borderColor: value === n ? 'var(--color-gold-400)' : 'rgba(255,255,255,.08)', background: value === n ? 'rgba(var(--accent-rgb),.16)' : 'rgba(255,255,255,.04)' }}>
          <span className="text-2xl">{HANGOVER_EMOJI[n]}</span>
          <span className="text-[10px] text-[#8d8da3]">{HANGOVER_LABELS[n]}</span>
        </button>
      ))}
    </div>
  )
}
