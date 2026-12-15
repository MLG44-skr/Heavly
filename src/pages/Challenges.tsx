import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Plus, Ticket } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { useAsync } from '../lib/useAsync'
import { toLocalInput } from '../lib/dates'
import { Empty, Sheet, Spinner } from '../components/ui'
import type { Challenge, Metric } from '../lib/types'

export const METRICS: Record<Metric, { label: string; desc: string; emoji: string }> = {
  most_units: { label: 'Mocna głowa', desc: 'Wygrywa najwięcej czystego alkoholu w oknie czasowym. Rywalizuj z umiarem', emoji: '🍻' },
  least_units: { label: 'Kto wypił najmniej', desc: 'Wygrywa najmniej czystego alkoholu', emoji: '🧘' },
  sober_days: { label: 'Najwięcej trzeźwych dni', desc: 'Wygrywa najwięcej dni bez picia', emoji: '🔥' },
}

const WINDOWS = [
  { label: 'Dziś wieczór (12 h)', hours: 12 },
  { label: 'Weekend (3 dni)', hours: 72 },
  { label: '7 dni', hours: 168 },
  { label: '30 dni', hours: 720 },
]

export default function Challenges() {
  const { auth } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)
  const [title, setTitle] = useState('')
  const [metric, setMetric] = useState<Metric>('most_units')
  const [win, setWin] = useState(0)
  const [code, setCode] = useState('')

  const { data, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from('challenges').select('*').order('ends_at', { ascending: false })
    if (error) throw error
    return data as Challenge[]
  }, [auth?.user.id])

  const create = async () => {
    const start = new Date()
    const end = new Date(start.getTime() + WINDOWS[win].hours * 3_600_000)
    const { data: c, error } = await supabase.from('challenges').insert({ creator: auth!.user.id, title: title.trim() || METRICS[metric].label, metric, starts_at: start.toISOString(), ends_at: end.toISOString() }).select('id').single()
    if (error) return toast(error.message, 'error')
    setCreating(false); setTitle(''); toast('Wyzwanie gotowe, zaproś ekipę kodem'); await reload(); nav(`/challenges/${c.id}`)
  }

  const join = async () => {
    const { data: id, error } = await supabase.rpc('join_challenge', { code })
    if (error) return toast(error.message, 'error')
    setJoining(false); setCode(''); toast('Jesteś w grze'); nav(`/challenges/${id}`)
  }

  if (loading) return <Spinner />
  const now = Date.now()

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button className="btn btn-primary flex-1" onClick={() => setCreating(true)}><Plus size={18} /> Nowe wyzwanie</button>
        <button className="btn" onClick={() => setJoining(true)}><Ticket size={18} /> Kod</button>
      </div>
      {!data?.length && <Empty>Brak wyzwań. Załóż pierwsze i rzuć kod ekipie.</Empty>}
      {data?.map((c) => {
        const live = new Date(c.ends_at).getTime() > now
        return (
          <Link key={c.id} to={`/challenges/${c.id}`} className="glass flex items-center gap-3 p-4">
            <div className="text-3xl">{METRICS[c.metric].emoji}</div>
            <div className="flex-1">
              <div className="font-medium">{c.title}</div>
              <div className="text-xs text-[#8d8da3]">{METRICS[c.metric].label} · {live ? `do ${new Date(c.ends_at).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })}` : 'zakończone'}</div>
            </div>
            {live && <span className="live-dot" />}
          </Link>
        )
      })}

      <Sheet open={creating} onClose={() => setCreating(false)} title="Nowe wyzwanie">
        <div className="space-y-4">
          <div><label className="label" htmlFor="ct">Nazwa</label><input id="ct" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. Sylwester u Kuby" /></div>
          <div className="space-y-2">
            <div className="label">Rodzaj</div>
            {(Object.keys(METRICS) as Metric[]).map((m) => (
              <button key={m} className="chip block w-full !rounded-2xl !p-3 text-left" data-on={metric === m} onClick={() => setMetric(m)}>
                <div>{METRICS[m].emoji} <b>{METRICS[m].label}</b></div><div className="text-xs opacity-70">{METRICS[m].desc}</div>
              </button>
            ))}
          </div>
          <div>
            <div className="label">Czas trwania (od teraz)</div>
            <div className="flex flex-wrap gap-2">{WINDOWS.map((w, i) => <button key={w.hours} className="chip" data-on={win === i} onClick={() => setWin(i)}>{w.label}</button>)}</div>
            <div className="mt-1 text-xs text-[#8d8da3]">do {toLocalInput(Date.now() + WINDOWS[win].hours * 3_600_000).replace('T', ' ')}</div>
          </div>
          <button className="btn btn-primary w-full" onClick={create}>Utwórz</button>
        </div>
      </Sheet>

      <Sheet open={joining} onClose={() => setJoining(false)} title="Dołącz kodem">
        <div className="space-y-4">
          <input className="input" placeholder="np. a1b2c3d4" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Kod zaproszenia" autoCapitalize="none" />
          <button className="btn btn-primary w-full" disabled={code.trim().length < 4} onClick={join}>Dołącz</button>
        </div>
      </Sheet>
    </div>
  )
}
