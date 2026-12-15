import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, Droplets, Plus, X } from 'lucide-react'
import { useAuth } from '../state/auth'
import { useStore } from '../state/store'
import { useNow } from '../lib/useNow'
import { bacLevel, calcBAC } from '../lib/alcohol'
import { useGameSettings } from '../lib/usePlayers'
import { SafetyCard } from '../components/SafetyCard'

export const GAMES = [
  { id: 'never', emoji: '🙊', title: 'Nigdy przenigdy', desc: 'Kto to robił, pije łyk. Grupa, bez graczy.', min: 0 },
  { id: 'who', emoji: '👆', title: 'Kto z nas', desc: 'Odliczanie i wszyscy wskazują. Najwięcej wskazań pije.', min: 0 },
  { id: 'truth', emoji: '🎭', title: 'Prawda czy wyzwanie', desc: 'Kolejka graczy. Spasujesz, wypijasz 2 łyki.', min: 2 },
  { id: 'wheel', emoji: '🎡', title: 'Ruletka', desc: 'Losuje, kto pije i ile. Czasem pije cała ekipa.', min: 2 },
] as const

/** Wspólny hook: czy gry mają wymusić tryb wody (wysokie promile). */
export function useForcedSoft() {
  const { active } = useStore()
  const { body } = useAuth()
  const now = useNow(30_000)
  const bac = active && body ? calcBAC(active.drinks, body, now) : 0
  return { forced: bacLevel(bac) === 'danger', bac, active, now }
}

export default function Games() {
  const { profile } = useAuth()
  const { players, setPlayers, soft, setSoft } = useGameSettings(profile?.nickname)
  const [name, setName] = useState('')
  const { forced, bac, active, now } = useForcedSoft()

  const add = () => {
    const n = name.trim().slice(0, 20)
    if (n && !players.some((p) => p.toLowerCase() === n.toLowerCase()) && players.length < 12) setPlayers([...players, n])
    setName('')
  }

  return (
    <div className="space-y-4">
      <Link to="/" className="btn btn-sm w-fit" aria-label="Wstecz"><ArrowLeft size={16} /></Link>

      <section className="glass rise p-5 text-center">
        <h1 className="font-display gold-text text-3xl font-bold">Gry imprezowe</h1>
        <p className="mt-2 text-sm text-[#b8b8c8]">Połóżcie telefon na środku stołu. Pij tylko tyle, na ile masz ochotę, zawsze możesz spasować albo pić wodę. Gry tylko 18+.</p>
      </section>

      {active && <SafetyCard bac={bac} drinks={active.drinks} now={now} />}
      {forced && <div role="alert" className="rounded-2xl border border-warn/40 bg-warn/10 p-3 text-sm text-[#ffcf99]">Masz już sporo na liczniku, więc gry są przełączone na tryb wody i soku.</div>}

      <section className="glass space-y-3 p-4">
        <label className="flex items-center justify-between gap-3">
          <span className="flex items-center gap-2 text-sm"><Droplets size={16} className="text-gold-400" /> Tryb wody (kary wodą lub sokiem)</span>
          <input type="checkbox" className="h-6 w-6 accent-[#f5b84b]" checked={soft || forced} disabled={forced} onChange={(e) => setSoft(e.target.checked)} aria-label="Tryb wody" />
        </label>
      </section>

      <section className="glass space-y-3 p-4">
        <div className="label !mb-0">Gracze ({players.length}/12)</div>
        <div className="flex flex-wrap gap-2">
          {players.map((p) => (
            <span key={p} className="chip flex items-center gap-1.5" data-on="true">{p}
              <button aria-label={`Usuń ${p}`} onClick={() => setPlayers(players.filter((x) => x !== p))}><X size={12} /></button>
            </span>
          ))}
          {!players.length && <span className="text-sm text-[#8d8da3]">Dodaj imiona, żeby grać w gry z kolejką.</span>}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add() }}>
          <input className="input" placeholder="Imię gracza" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} aria-label="Imię gracza" />
          <button className="btn btn-primary" aria-label="Dodaj gracza"><Plus size={18} /></button>
        </form>
      </section>

      <section className="space-y-2">
        {GAMES.map((g) => {
          const locked = players.length < g.min
          return (
            <Link key={g.id} to={locked ? '#' : `/games/${g.id}`} aria-disabled={locked} onClick={(e) => locked && e.preventDefault()}
              className="glass flex items-center gap-3 p-4" style={{ opacity: locked ? 0.5 : 1 }}>
              <div className="text-4xl">{g.emoji}</div>
              <div className="flex-1"><div className="font-display text-lg font-semibold">{g.title}</div><div className="text-xs text-[#8d8da3]">{locked ? `Potrzeba min. ${g.min} graczy` : g.desc}</div></div>
            </Link>
          )
        })}
      </section>
    </div>
  )
}
