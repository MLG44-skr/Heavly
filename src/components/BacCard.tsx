import { Link } from 'react-router-dom'
import { bacLevel, formatBac, hoursToSober, type BacLevel } from '../lib/alcohol'

const COLOR: Record<BacLevel, string> = { ok: '#3ddc97', warn: '#ffa94d', danger: '#ff5c6c' }

/** Okrągły wskaźnik promili, skala 0–2‰. */
export function BacRing({ bac, size = 190 }: { bac: number; size?: number }) {
  const lvl = bacLevel(bac)
  const c = COLOR[lvl]
  const r = size / 2 - 14
  const circ = 2 * Math.PI * r
  const pct = Math.min(bac / 2, 1)
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(255,255,255,.07)" strokeWidth="12" />
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={c} strokeWidth="12" strokeLinecap="round"
          strokeDasharray={circ} strokeDashoffset={circ * (1 - pct)}
          style={{ transition: 'stroke-dashoffset .8s, stroke .4s', filter: `drop-shadow(0 0 10px ${c}88)` }} />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <div className="font-display text-5xl font-bold" style={{ color: c }}>{formatBac(bac)}</div>
        <div className="text-xs tracking-widest text-[#8d8da3]">‰ PROMILA</div>
      </div>
    </div>
  )
}

export function BacInfo({ bac, hasBody }: { bac: number; hasBody: boolean }) {
  if (!hasBody) {
    return (
      <div className="glass p-4 text-sm text-[#b8b8c8]">
        Żeby liczyć promile, podaj wagę i płeć w <Link to="/profile" className="text-gold-400 underline">profilu</Link>. Zostają tylko u Ciebie.
      </div>
    )
  }
  const h = hoursToSober(bac)
  return (
    <div className="text-center text-sm text-[#8d8da3]">
      {bac > 0 ? <>Trzeźwość za ok. <b className="text-white">{Math.floor(h)} h {Math.round((h % 1) * 60)} min</b> · </> : null}
      szacunek ±25%, <b>nie</b> do decyzji o prowadzeniu
    </div>
  )
}
