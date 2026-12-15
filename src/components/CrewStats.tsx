import { useState } from 'react'
import { supabase } from '../lib/supabase'
import { useAsync } from '../lib/useAsync'
import { fmt, fmtG } from '../lib/stats'
import { Avatar } from './Avatar'
import type { FriendStat } from '../lib/types'

type Period = '7d' | '30d' | 'total'
const LABEL: Record<Period, string> = { '7d': '7 dni', '30d': '30 dni', total: 'Razem' }
const val = (r: FriendStat, p: Period) => (p === '7d' ? r.units_7d : p === '30d' ? r.units_30d : r.units_total)

export function CrewStats({ refreshKey }: { refreshKey?: unknown }) {
  const [period, setPeriod] = useState<Period>('7d')
  const { data, loading, error } = useAsync(async () => {
    const { data, error } = await supabase.rpc('friends_stats')
    if (error) throw error
    return (data ?? []).map((r: FriendStat) => ({ ...r, units_7d: Number(r.units_7d), units_30d: Number(r.units_30d), units_total: Number(r.units_total) })) as FriendStat[]
  }, [refreshKey])

  if (loading) return null
  if (error) return <p className="px-1 text-xs text-[#8d8da3]">Statystyki ekipy: {/(function|schema cache)/i.test(error) ? 'uruchom migrację 0004 w Supabase.' : error}</p>
  const rows = data ?? []
  if (rows.length < 2) return null // same ja = brak ekipy do porównania

  const sorted = [...rows].sort((a, b) => val(b, period) - val(a, period))
  const total = rows.reduce((a, r) => a + val(r, period), 0)
  const max = Math.max(1, ...rows.map((r) => val(r, period)))
  const topStreak = [...rows].sort((a, b) => b.drink_streak - a.drink_streak)[0]
  const soberest = [...rows].sort((a, b) => b.sober_days_30 - a.sober_days_30)[0]

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between px-1">
        <div className="label !mb-0">Statystyki ekipy</div>
        <div className="flex gap-1">
          {(Object.keys(LABEL) as Period[]).map((p) => <button key={p} className="chip !px-3 !py-1 text-xs" data-on={period === p} onClick={() => setPeriod(p)}>{LABEL[p]}</button>)}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2">
        <div className="glass p-3"><div className="label !mb-1">Razem</div><div className="font-display text-xl font-semibold">{fmtG(total)}</div><div className="text-xs text-[#8d8da3]">czystego alkoholu</div></div>
        <div className="glass p-3"><div className="label !mb-1">Średnio</div><div className="font-display text-xl font-semibold">{fmt(total / rows.length)}</div><div className="text-xs text-[#8d8da3]">na osobę</div></div>
        <div className="glass p-3"><div className="label !mb-1">Ekipa</div><div className="font-display text-xl font-semibold">{rows.length}</div><div className="text-xs text-[#8d8da3]">osób</div></div>
      </div>

      <div className="glass divide-y divide-white/5">
        {sorted.map((r, i) => (
          <div key={r.user_id} className="flex items-center gap-3 p-3" style={r.is_me ? { background: 'rgba(245,184,75,.06)' } : undefined}>
            <div className="w-5 text-center text-sm text-[#8d8da3]">{i + 1}</div>
            <Avatar nickname={r.nickname} color={r.color} url={r.avatar_url} size={32} />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between text-sm"><span className="truncate font-medium">{r.is_me ? 'Ty' : r.nickname}</span><b>{fmtG(val(r, period))}</b></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${(val(r, period) / max) * 100}%`, background: 'linear-gradient(90deg,#ffd98f,#e8962a)' }} /></div>
              <div className="mt-1 text-[11px] text-[#8d8da3]">seria {r.drink_streak} dni (rekord {r.record_streak}) · {r.sober_days_30} trzeźwych z 30 dni · {r.sessions_total} melanży</div>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-2 text-sm">
        <div className="glass p-3">🔥 Najdłuższa seria teraz<div className="font-medium">{topStreak.drink_streak > 0 ? `${topStreak.is_me ? 'Ty' : topStreak.nickname}: ${topStreak.drink_streak} dni` : 'nikt'}</div></div>
        <div className="glass p-3">🧘 Najwięcej trzeźwych (30 dni)<div className="font-medium">{soberest.is_me ? 'Ty' : soberest.nickname}: {soberest.sober_days_30}</div></div>
      </div>
    </section>
  )
}
