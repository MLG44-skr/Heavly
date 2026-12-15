import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Pencil, Plus, Sparkles, Square, Trash2 } from 'lucide-react'
import { WrappedSheet } from '../components/WrappedSheet'
import { HangoverPicker } from '../components/HangoverPicker'
import { sessionWrapped } from '../lib/wrapped'
import { confetti } from '../lib/confetti'
import { buzzSuccess } from '../lib/haptics'
import { useStore } from '../state/store'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { useNow } from '../lib/useNow'
import { bacTimeline, calcBAC, simulate, formatBac } from '../lib/alcohol'
import { drinkTotals, fmt, fmtG, money, sessionEnd, sessionTotals } from '../lib/stats'
import { formatDuration, toLocalInput } from '../lib/dates'
import { BacInfo, BacRing } from '../components/BacCard'
import { SafetyCard } from '../components/SafetyCard'
import { PhotoGrid } from '../components/PhotoGrid'
import { DrinkSheet } from '../components/DrinkSheet'
import { TYPE_META } from '../components/presets'
import { Confirm, Empty, Sheet, Spinner, Stat } from '../components/ui'
import type { Drink } from '../lib/types'

function BacChart({ pts }: { pts: { t: number; bac: number }[] }) {
  if (pts.length < 2) return null
  const w = 320, h = 90
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t
  const max = Math.max(0.6, ...pts.map((p) => p.bac))
  const x = (t: number) => ((t - t0) / (t1 - t0 || 1)) * w
  const y = (b: number) => h - (b / max) * (h - 6) - 3
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${x(p.t).toFixed(1)},${y(p.bac).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" role="img" aria-label="Wykres promili w czasie">
      <defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#f5b84b" stopOpacity=".35" /><stop offset="1" stopColor="#f5b84b" stopOpacity="0" /></linearGradient></defs>
      <line x1="0" x2={w} y1={y(0.5)} y2={y(0.5)} stroke="#ff5c6c" strokeOpacity=".4" strokeDasharray="3 4" />
      <path d={`${line} L${w},${h} L0,${h} Z`} fill="url(#bg)" />
      <path d={line} fill="none" stroke="#f5b84b" strokeWidth="2" />
    </svg>
  )
}

export default function SessionPage() {
  const { id } = useParams()
  const { sessions, loading, addDrink, updateDrink, deleteDrink, endSession, deleteSession, updateSession } = useStore()
  const { body } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const now = useNow(15_000)
  const [sheet, setSheet] = useState<{ drink: Drink | null } | null>(null)
  const [delDrink, setDelDrink] = useState<Drink | null>(null)
  const [delSession, setDelSession] = useState(false)
  const [ending, setEnding] = useState(false)
  const [edit, setEdit] = useState(false)
  const [params, setParams] = useSearchParams()
  const [wrapOpen, setWrapOpen] = useState(params.get('wrapped') === '1')
  const [title, setTitle] = useState('')
  const [start, setStart] = useState('')
  const [end, setEnd] = useState('')

  const s = sessions.find((x) => x.id === id)
  const until = s ? sessionEnd(s, now) : now
  const drinks = useMemo(() => (s ? [...s.drinks].sort((a, b) => +new Date(b.consumed_at) - +new Date(a.consumed_at)) : []), [s])

  if (loading) return <Spinner />
  if (!s) return <Empty>Nie ma takiej sesji. <Link to="/" className="text-gold-400 underline">Wróć</Link></Empty>

  const live = !s.ended_at
  const tot = sessionTotals(s)
  const bac = body ? calcBAC(s.drinks, body, now) : 0
  const peak = body ? simulate(s.drinks, body, until).peak : 0
  const pts = body ? bacTimeline(s.drinks, body, until) : []

  const openEdit = () => { setTitle(s.title); setStart(toLocalInput(s.started_at)); setEnd(s.ended_at ? toLocalInput(s.ended_at) : ''); setEdit(true) }
  const saveEdit = async () => {
    const st = new Date(start)
    const patch: { title: string; started_at: string; ended_at?: string } = { title: title.trim() || 'Melanż', started_at: st.toISOString() }
    if (!live) {
      const en = end ? new Date(end) : null
      if (!en) { toast('Podaj koniec melanżu', 'error'); return }
      if (en < st) { toast('Koniec przed startem?', 'error'); return }
      patch.ended_at = en.toISOString()
    }
    try { await updateSession(s.id, patch); setEdit(false); toast('Zapisano') }
    catch (e) { toast((e as Error).message, 'error') }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link to={live ? '/' : '/history'} className="btn btn-sm" aria-label="Wstecz"><ArrowLeft size={16} /></Link>
        <div className="flex gap-2">
          <button className="btn btn-sm" aria-label="Edytuj sesję" onClick={openEdit}><Pencil size={16} /></button>
          <button className="btn btn-sm btn-danger" aria-label="Usuń sesję" onClick={() => setDelSession(true)}><Trash2 size={16} /></button>
        </div>
      </div>

      <section className="glass rise p-5 text-center">
        <div className="flex items-center justify-center gap-2">
          {live && <span className="live-dot" />}
          <h1 className="font-display text-2xl font-semibold">{s.title}</h1>
        </div>
        <div className="mt-1 text-sm text-[#8d8da3]">
          {new Date(s.started_at).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })} · {formatDuration(until - new Date(s.started_at).getTime())}
        </div>
        {live ? (
          <div className="mt-4 flex flex-col items-center gap-3"><BacRing bac={bac} /><BacInfo bac={bac} hasBody={!!body} /></div>
        ) : body ? (
          <div className="mt-3 text-sm text-[#8d8da3]">Szczyt: <b className="text-white">{formatBac(peak)}‰</b></div>
        ) : null}
        {pts.length > 1 && <div className="mt-4"><BacChart pts={pts} /></div>}
      </section>

      {live && <SafetyCard bac={bac} drinks={s.drinks} now={now} />}

      {!live && s.drinks.length > 0 && (
        <section className="glass space-y-3 p-4">
          <div className="flex items-center justify-between">
            <div className="label !mb-0">Dzień po: jak się czujesz?</div>
            <button className="btn btn-sm" onClick={() => setWrapOpen(true)}><Sparkles size={14} /> Podsumowanie</button>
          </div>
          <HangoverPicker value={s.hangover} onPick={async (n) => { try { await updateSession(s.id, { hangover: n }); toast('Zapisane. Heavly uczy się Twojego limitu') } catch (e) { toast((e as Error).message, 'error') } }} />
        </section>
      )}
      <WrappedSheet open={wrapOpen} onClose={() => { setWrapOpen(false); if (params.has('wrapped')) setParams({}, { replace: true }) }} data={wrapOpen ? sessionWrapped(s, body) : null} />

      <div className="grid grid-cols-4 gap-2">
        <Stat label="Drinki" value={tot.count} />
        <Stat label="Alkohol" value={fmtG(tot.units)} />
        <Stat label="kcal" value={Math.round(tot.kcal)} />
        <Stat label="Zł" value={fmt(tot.spent, 0)} />
      </div>

      {live ? (
        <div className="flex gap-2">
          <button className="btn btn-primary flex-1" onClick={() => setSheet({ drink: null })}><Plus size={18} /> Dodaj drinka</button>
          <button className="btn btn-danger" aria-label="Zakończ melanż" onClick={() => setEnding(true)}><Square size={16} /> Koniec</button>
        </div>
      ) : (
        <button className="btn w-full" onClick={() => setSheet({ drink: null })}><Plus size={18} /> Dodaj zaległy drink</button>
      )}

      <section className="space-y-2">
        {drinks.length === 0 && <Empty>Pusto. Dodaj pierwszego drinka.</Empty>}
        {drinks.map((d) => {
          const t = drinkTotals(d)
          return (
            <div key={d.id} className="glass flex items-center gap-3 p-3">
              <div className="text-2xl">{TYPE_META[d.type]?.emoji ?? '🥂'}</div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{d.qty}× {d.name || TYPE_META[d.type]?.label}</div>
                <div className="text-xs text-[#8d8da3]">
                  {new Date(d.consumed_at).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' })} · {d.volume_ml} ml · {d.abv}% · {fmtG(t.units)}{d.price ? ` · ${money(t.spent)}` : ''}
                </div>
                {d.note && <div className="truncate text-xs text-[#b8b8c8]">„{d.note}”</div>}
              </div>
              <button className="btn btn-sm" aria-label="Edytuj drinka" onClick={() => setSheet({ drink: d })}><Pencil size={14} /></button>
              <button className="btn btn-sm btn-danger" aria-label="Usuń drinka" onClick={() => setDelDrink(d)}><Trash2 size={14} /></button>
            </div>
          )
        })}
      </section>

      <PhotoGrid sessionId={s.id} partyId={s.party_id ?? null} />

      <DrinkSheet open={!!sheet} onClose={() => setSheet(null)} initial={sheet?.drink}
        minTime={s.ended_at ? new Date(s.started_at) : undefined}
        onSave={(d) => (sheet?.drink ? updateDrink(sheet.drink.id, d) : addDrink(s.id, d))} />

      <Confirm open={!!delDrink} text={`Usunąć „${delDrink?.name || delDrink?.type}” (${delDrink?.qty}×)?`} confirmLabel="Usuń"
        onNo={() => setDelDrink(null)} onYes={async () => { const d = delDrink!; setDelDrink(null); await deleteDrink(d.id); toast('Usunięto drinka') }} />
      <Confirm open={ending} text="Zakończyć ten melanż?" confirmLabel="Zakończ" onNo={() => setEnding(false)}
        onYes={async () => { setEnding(false); await endSession(s.id); confetti(); buzzSuccess(); toast('Melanż zakończony'); setWrapOpen(true) }} />
      <Confirm open={delSession} text="Usunąć całą sesję razem z drinkami? Tego nie cofniesz." confirmLabel="Usuń"
        onNo={() => setDelSession(false)} onYes={async () => { await deleteSession(s.id); toast('Sesja usunięta'); nav('/') }} />

      <Sheet open={edit} onClose={() => setEdit(false)} title="Edytuj sesję">
        <div className="space-y-4">
          <div><label className="label" htmlFor="et">Nazwa</label><input id="et" className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div><label className="label" htmlFor="es">Start</label><input id="es" type="datetime-local" className="input" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          {!live && <div><label className="label" htmlFor="ee">Koniec</label><input id="ee" type="datetime-local" className="input" value={end} onChange={(e) => setEnd(e.target.value)} /></div>}
          <button className="btn btn-primary w-full" onClick={saveEdit}>Zapisz</button>
        </div>
      </Sheet>
    </div>
  )
}
