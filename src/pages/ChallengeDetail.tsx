import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Copy, LogOut } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { useAsync } from '../lib/useAsync'
import { Empty, Spinner } from '../components/ui'
import { METRICS } from './Challenges'
import { fmt } from '../lib/stats'
import { unitsToGrams } from '../lib/alcohol'
import { Avatar } from '../components/Avatar'
import type { Challenge, LeaderRow, Metric } from '../lib/types'

const score = (m: Metric, r: LeaderRow) => (m === 'sober_days' ? r.sober_days : r.units)
const sorter = (m: Metric) => (a: LeaderRow, b: LeaderRow) =>
  m === 'least_units' ? a.units - b.units : score(m, b) - score(m, a)

export default function ChallengeDetail() {
  const { id } = useParams()
  const { auth } = useAuth()
  const toast = useToast()
  const nav = useNavigate()

  const { data, loading, error, reload } = useAsync(async () => {
    const [c, l] = await Promise.all([
      supabase.from('challenges').select('*').eq('id', id!).single(),
      supabase.rpc('challenge_leaderboard', { p_challenge: id }),
    ])
    if (c.error) throw c.error
    if (l.error) throw l.error
    const rows = (l.data ?? []) as LeaderRow[]
    const { data: ps } = await supabase.from('profiles').select('id,avatar_url').in('id', rows.map((r) => r.user_id))
    const av = new Map((ps ?? []).map((p: { id: string; avatar_url: string | null }) => [p.id, p.avatar_url]))
    return { c: c.data as Challenge, rows: rows.map((r) => ({ ...r, avatar_url: av.get(r.user_id) ?? null })) }
  }, [id])

  if (loading) return <Spinner />
  if (error || !data) return <Empty>Nie masz dostępu do tego wyzwania. <Link to="/challenges" className="text-gold-400 underline">Wróć</Link></Empty>

  const { c, rows } = data
  const sorted = [...rows].sort(sorter(c.metric))
  const live = new Date(c.ends_at).getTime() > Date.now()
  const label = c.metric === 'sober_days' ? 'dni' : 'g'

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link to="/challenges" className="btn btn-sm" aria-label="Wstecz"><ArrowLeft size={16} /></Link>
        <button className="btn btn-sm btn-danger" onClick={async () => {
          if (!confirm('Opuścić to wyzwanie?')) return
          await supabase.from('challenge_members').delete().eq('challenge_id', c.id).eq('user_id', auth!.user.id)
          toast('Wyszedłeś'); nav('/challenges')
        }}><LogOut size={14} /> Wyjdź</button>
      </div>

      <section className="glass rise p-5 text-center">
        <div className="text-4xl">{METRICS[c.metric].emoji}</div>
        <h1 className="font-display mt-1 text-2xl font-semibold">{c.title}</h1>
        <div className="text-sm text-[#8d8da3]">{METRICS[c.metric].label} · {live ? 'trwa' : 'zakończone'} do {new Date(c.ends_at).toLocaleString('pl-PL', { dateStyle: 'short', timeStyle: 'short' })}</div>
        <button className="btn btn-sm mt-4" onClick={async () => {
          const text = `Dołącz do wyzwania „${c.title}” w Heavly. Kod: ${c.invite_code}`
          if (navigator.share) { try { await navigator.share({ text }); return } catch { /* anulowano */ } }
          await navigator.clipboard.writeText(c.invite_code); toast('Kod skopiowany')
        }}><Copy size={14} /> Kod: <b className="tracking-widest">{c.invite_code}</b></button>
      </section>

      <section className="space-y-2">
        {sorted.map((r, i) => (
          <div key={r.user_id} className="glass flex items-center gap-3 p-3" style={r.user_id === auth!.user.id ? { borderColor: 'rgba(245,184,75,.5)' } : undefined}>
            <div className="font-display w-8 text-center text-xl">{['🥇', '🥈', '🥉'][i] ?? i + 1}</div>
            <Avatar nickname={r.nickname} color={r.color} url={r.avatar_url} />
            <div className="flex-1"><div className="font-medium">{r.nickname}</div><div className="text-xs text-[#8d8da3]">{r.drink_days} dni z piciem · {r.sober_days} trzeźwych</div></div>
            <div className="font-display text-xl font-semibold">{c.metric === 'sober_days' ? fmt(score(c.metric, r), 0) : String(Math.round(unitsToGrams(score(c.metric, r))))} <span className="text-xs text-[#8d8da3]">{label}</span></div>
          </div>
        ))}
      </section>
      {c.metric === 'most_units' && <p className="px-2 text-center text-xs text-[#8d8da3]">Nie ścigaj się ponad siły. Wygrana nie jest warta szpitala.</p>}
      <button className="btn w-full" onClick={() => void reload()}>Odśwież ranking</button>
    </div>
  )
}
