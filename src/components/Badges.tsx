import { computeBadges } from '../lib/badges'
import { useStore } from '../state/store'

export function Badges() {
  const { sessions, drinkRecord, record } = useStore()
  const list = computeBadges({ sessions, drinkRecord, soberRecord: record })
  const got = list.filter((b) => b.earned).length
  return (
    <section className="glass p-5">
      <div className="mb-3 flex items-baseline justify-between"><div className="font-display text-lg font-semibold">Odznaki</div><div className="text-sm text-[#8d8da3]">{got}/{list.length}</div></div>
      <div className="grid grid-cols-3 gap-2">
        {list.map((b) => (
          <div key={b.id} title={b.desc} className="rounded-2xl border border-white/10 p-3 text-center" style={{ opacity: b.earned ? 1 : 0.45, background: b.earned ? 'rgba(245,184,75,.1)' : 'rgba(255,255,255,.03)' }}>
            <div className="text-3xl" style={{ filter: b.earned ? 'none' : 'grayscale(1)' }}>{b.emoji}</div>
            <div className="mt-1 text-xs font-medium leading-tight">{b.title}</div>
            <div className="mt-0.5 text-[10px] leading-tight text-[#8d8da3]">{b.earned ? 'zdobyta' : b.progress ?? b.desc}</div>
          </div>
        ))}
      </div>
    </section>
  )
}
