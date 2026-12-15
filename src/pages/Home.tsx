import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Dices, Home as HomeIcon, PartyPopper, Plus, Play, Square } from 'lucide-react'
import { HangoverPicker } from '../components/HangoverPicker'
import { Onboarding } from '../components/Onboarding'
import { HOME_PROMPT } from '../lib/goHome'
import { pendingHangover, HANGOVER_EMOJI } from '../lib/hangover'
import { confetti } from '../lib/confetti'
import { buzzSuccess } from '../lib/haptics'
import { useCountUp } from '../lib/useCountUp'
import { useStore } from '../state/store'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { useNow } from '../lib/useNow'
import { calcBAC } from '../lib/alcohol'
import { fmtG, money, sessionTotals } from '../lib/stats'
import { formatDuration } from '../lib/dates'
import { BacInfo, BacRing } from '../components/BacCard'
import { SafetyCard } from '../components/SafetyCard'
import { computeBadges } from '../lib/badges'
import { DrinkSheet } from '../components/DrinkSheet'
import { Confirm, Spinner, Stat } from '../components/ui'

export default function Home() {
  const { sessions, active, drinkStreak, drinkRecord, record, loading, startSession, endSession, addDrink, updateSession } = useStore()
  const { body, auth } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const now = useNow(15_000)
  const [adding, setAdding] = useState(false)
  const [ending, setEnding] = useState(false)

  // nowa odznaka → toast (pierwsze uruchomienie tylko zapamiętuje stan)
  useEffect(() => {
    if (loading || !auth) return
    const key = `heavly:badges:${auth.user.id}`
    const earned = computeBadges({ sessions, drinkRecord, soberRecord: record }).filter((b) => b.earned)
    const prev = localStorage.getItem(key)
    if (prev) {
      const seen = new Set(JSON.parse(prev) as string[])
      const fresh = earned.filter((b) => !seen.has(b.id))
      fresh.forEach((b) => toast(`${b.emoji} Nowa odznaka: ${b.title}`))
      if (fresh.length) { confetti(); buzzSuccess() }
    }
    localStorage.setItem(key, JSON.stringify(earned.map((b) => b.id)))
  }, [sessions, drinkRecord, record, loading, auth, toast])

  const streakShown = useCountUp(drinkStreak)
  if (loading) return <Spinner />
  const pending = pendingHangover(sessions, now)

  const weekAgo = now - 7 * 86_400_000
  const week = sessions.filter((s) => new Date(s.started_at).getTime() >= weekAgo)
    .reduce((a, s) => { const t = sessionTotals(s); return { u: a.u + t.units, k: a.k + t.kcal, m: a.m + t.spent } }, { u: 0, k: 0, m: 0 })

  const tot = active ? sessionTotals(active) : null
  const bac = active && body ? calcBAC(active.drinks, body, now) : 0

  return (
    <div className="space-y-4">
      <section className="glass rise relative overflow-hidden p-6 text-center">
        <div className="label">Streak alkoholowy</div>
        <div className="font-display gold-text text-8xl font-bold leading-none">{streakShown}</div>
        <div className="mt-1 text-sm text-[#b8b8c8]">{drinkStreak === 1 ? 'dzień' : 'dni'} z rzędu</div>
        <div className="mt-2 text-sm text-[#8d8da3]">rekord: <b className="text-white">{drinkRecord}</b> {drinkRecord === 1 ? 'dzień' : 'dni'}</div>
      </section>

      {pending && !active && (
        <section className="glass rise space-y-3 p-4">
          <div className="font-medium">{HANGOVER_EMOJI[3]} Dzień po „{pending.title}”: jak się czujesz?</div>
          <HangoverPicker onPick={async (n) => { try { await updateSession(pending.id, { hangover: n }); toast('Zapisane. Heavly uczy się Twojego limitu') } catch (e) { toast((e as Error).message, 'error') } }} />
        </section>
      )}

      {active ? (
        <section className="glass rise space-y-4 p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2"><span className="live-dot" /><span className="font-display text-lg font-semibold">{active.title}</span></div>
            <span className="text-sm text-[#8d8da3]">{formatDuration(now - new Date(active.started_at).getTime())}</span>
          </div>
          <div className="flex justify-center"><BacRing bac={bac} /></div>
          <BacInfo bac={bac} hasBody={!!body} />
          <div className="grid grid-cols-3 gap-2 text-center">
            <div><div className="font-display text-xl font-semibold">{tot!.count}</div><div className="label !mb-0">drinki</div></div>
            <div><div className="font-display text-xl font-semibold">{fmtG(tot!.units)}</div><div className="label !mb-0">alkoholu</div></div>
            <div><div className="font-display text-xl font-semibold">{Math.round(tot!.kcal)}</div><div className="label !mb-0">kcal</div></div>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-primary min-w-0 flex-1 !px-3" onClick={() => setAdding(true)}><Plus size={18} /> Dodaj drinka</button>
            <Link to={`/s/${active.id}`} className="btn !px-3">Szczegóły</Link>
            <button className="btn btn-danger !px-3" aria-label="Zakończ melanż" onClick={() => setEnding(true)}><Square size={16} /></button>
          </div>
          <SafetyCard bac={bac} drinks={active.drinks} now={now} />
          <button className="btn w-full" onClick={() => void HOME_PROMPT(toast)}><HomeIcon size={16} /> Wracam do domu</button>
        </section>
      ) : (
        <button className="btn btn-primary rise w-full !py-5 text-lg" onClick={async () => {
          try { const id = await startSession(); toast('Melanż wystartował 🍻'); nav(`/s/${id}`) } catch (e) { toast((e as Error).message, 'error') }
        }}><Play size={20} /> Zacznij melanż</button>
      )}

      <Link to={active?.party_id ? `/party/${active.party_id}` : '/party'} className="glass flex items-center gap-3 p-4">
        <PartyPopper className="text-gold-400" />
        <div className="flex-1"><div className="font-medium">{active?.party_id ? 'Impreza trwa: zobacz ranking na żywo' : 'Wspólny melanż'}</div><div className="text-xs text-[#8d8da3]">{active?.party_id ? 'Twoje drinki liczą się do imprezy' : 'Załóż imprezę albo dołącz kodem'}</div></div>
      </Link>

      <Link to="/games" className="glass flex items-center gap-3 p-4">
        <Dices className="text-gold-400" />
        <div className="flex-1"><div className="font-medium">Gry imprezowe</div><div className="text-xs text-[#8d8da3]">Nigdy przenigdy, Kto z nas, Prawda czy wyzwanie, Ruletka</div></div>
      </Link>

      <div className="grid grid-cols-3 gap-2">
        <Stat label="7 dni" value={fmtG(week.u)} sub="alkoholu" />
        <Stat label="7 dni" value={Math.round(week.k)} sub="kcal" />
        <Stat label="7 dni" value={money(week.m)} sub="wydane" />
      </div>

      <DrinkSheet open={adding} onClose={() => setAdding(false)} onSave={(d) => addDrink(active!.id, d)} />
      <Confirm open={ending} text="Zakończyć ten melanż? Trafi do historii." confirmLabel="Zakończ"
        onNo={() => setEnding(false)} onYes={async () => { const id = active!.id; setEnding(false); await endSession(id); confetti(); buzzSuccess(); nav(`/s/${id}?wrapped=1`) }} />
      <Onboarding />
    </div>
  )
}

