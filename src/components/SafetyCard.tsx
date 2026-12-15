import { Link } from 'react-router-dom'
import { Droplets, Phone } from 'lucide-react'
import { FAST_PACE_UNITS, bacLevel, formatBac, unitsInLastHour, type DrinkLike } from '../lib/alcohol'
import { useAuth } from '../state/auth'

/** Pokazuje się tylko wtedy, gdy jest powód: wysokie promile albo bardzo szybkie tempo. */
export function SafetyCard({ bac, drinks, now }: { bac: number; drinks: DrinkLike[]; now: number }) {
  const { emergencyPhone } = useAuth()
  const high = bacLevel(bac) === 'danger'
  const fast = unitsInLastHour(drinks, now) >= FAST_PACE_UNITS
  if (!high && !fast) return null
  return (
    <div role="alert" className="space-y-3 rounded-2xl border border-danger/40 bg-danger/10 p-4">
      <div className="font-display text-lg font-semibold text-[#ff9aa5]">
        {high ? `Jesteś mocno wstawiony (${formatBac(bac)}‰)` : 'Bardzo szybkie tempo'}
      </div>
      <ul className="space-y-1 text-sm text-[#e8c0c6]">
        <li className="flex items-center gap-2"><Droplets size={14} /> Zrób przerwę: woda i coś do jedzenia.</li>
        <li>Nie prowadź i nie wracaj sam. Daj znać komuś zaufanemu.</li>
        {high && <li>Jeśli ktoś nie reaguje, wymiotuje i jest nieprzytomny: dzwoń od razu pod <b>112</b>.</li>}
      </ul>
      <div className="flex gap-2">
        {emergencyPhone
          ? <a href={`tel:${emergencyPhone.replace(/[^+\d]/g, '')}`} className="btn btn-sm btn-primary"><Phone size={14} /> Zadzwoń po pomoc</a>
          : <Link to="/profile" className="btn btn-sm">Dodaj numer awaryjny</Link>}
        <a href="tel:112" className="btn btn-sm btn-danger">112</a>
      </div>
    </div>
  )
}
