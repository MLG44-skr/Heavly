import { useState } from 'react'
import { Ban, Check, Flag, Search, UserMinus, UserPlus, X } from 'lucide-react'
import { ReportSheet } from '../components/ReportSheet'
import { blockUser, type ReportKind } from '../lib/moderation'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useToast } from '../state/toast'
import { useAsync } from '../lib/useAsync'
import { Empty, Spinner } from '../components/ui'
import { Avatar } from '../components/Avatar'
import { CrewStats } from '../components/CrewStats'
import type { Friendship, Profile } from '../lib/types'

const Dot = ({ p }: { p: Pick<Profile, 'color' | 'nickname' | 'avatar_url'> }) => <Avatar nickname={p.nickname} color={p.color} url={p.avatar_url} />

export default function Friends() {
  const { auth } = useAuth()
  const uid = auth!.user.id
  const toast = useToast()
  const [q, setQ] = useState('')
  const [rep, setRep] = useState<{ kind: ReportKind; id: string; label: string } | null>(null)
  const [results, setResults] = useState<Profile[] | null>(null)

  const { data, loading, reload } = useAsync(async () => {
    const { data: fr, error } = await supabase.from('friendships').select('*')
    if (error) throw error
    const rows = (fr ?? []) as Friendship[]
    const ids = [...new Set(rows.map((r) => (r.requester === uid ? r.addressee : r.requester)))]
    const { data: ps } = ids.length ? await supabase.from('profiles').select('*').in('id', ids) : { data: [] }
    const map = new Map(((ps ?? []) as Profile[]).map((p) => [p.id, p]))
    return rows.map((r) => ({ ...r, other: map.get(r.requester === uid ? r.addressee : r.requester)! })).filter((r) => r.other)
  }, [uid])

  const search = async () => {
    const term = q.trim().replace(/[%_]/g, '')
    if (term.length < 2) return
    const { data: ps } = await supabase.from('profiles').select('*').ilike('nickname', `${term}%`).neq('id', uid).limit(10)
    setResults((ps ?? []) as Profile[])
  }

  const act = async (fn: () => PromiseLike<{ error: { message: string } | null }>, ok: string) => {
    const { error } = await fn()
    if (error) toast(error.message.includes('duplicate') ? 'Już zaproszony' : error.message, 'error')
    else { toast(ok); await reload() }
  }

  if (loading) return <Spinner />
  const rel = data ?? []
  const incoming = rel.filter((r) => r.status === 'pending' && r.addressee === uid)
  const outgoing = rel.filter((r) => r.status === 'pending' && r.requester === uid)
  const friends = rel.filter((r) => r.status === 'accepted')
  const known = new Set(rel.map((r) => r.other.id))

  return (
    <div className="space-y-5">
      <CrewStats refreshKey={friends.length} />

      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void search() }}>
        <input className="input" placeholder="Szukaj po nicku…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Szukaj znajomych" />
        <button className="btn btn-primary" aria-label="Szukaj"><Search size={18} /></button>
      </form>

      {results && (
        <section className="space-y-2">
          {results.length === 0 && <Empty>Nikogo takiego nie ma.</Empty>}
          {results.map((p) => (
            <div key={p.id} className="glass flex items-center gap-3 p-3">
              <Dot p={p} /><span className="flex-1">{p.nickname}</span>
              {known.has(p.id) ? <span className="text-xs text-[#8d8da3]">już w ekipie</span> :
                <button className="btn btn-sm btn-primary" onClick={() => act(() => supabase.from('friendships').insert({ requester: uid, addressee: p.id }), `Zaproszenie dla ${p.nickname} poszło`)}><UserPlus size={14} /> Zaproś</button>}
            </div>
          ))}
        </section>
      )}

      {incoming.length > 0 && (
        <section className="space-y-2">
          <div className="label px-1">Zaproszenia do Ciebie</div>
          {incoming.map((r) => (
            <div key={r.id} className="glass flex items-center gap-3 p-3">
              <Dot p={r.other} /><span className="flex-1">{r.other.nickname}</span>
              <button className="btn btn-sm btn-primary" aria-label="Przyjmij" onClick={() => act(() => supabase.from('friendships').update({ status: 'accepted' }).eq('id', r.id), 'Dołączył do ekipy')}><Check size={14} /></button>
              <button className="btn btn-sm btn-danger" aria-label="Odrzuć" onClick={() => act(() => supabase.from('friendships').delete().eq('id', r.id), 'Odrzucono')}><X size={14} /></button>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-2">
        <div className="label px-1">Ekipa ({friends.length})</div>
        {friends.length === 0 && <Empty>Dodaj znajomych po nicku. Bez ekipy ranking i mapa nie mają sensu.</Empty>}
        {friends.map((r) => (
          <div key={r.id} className="glass flex items-center gap-3 p-3">
            <Dot p={r.other} /><span className="flex-1">{r.other.nickname}</span>
            <button className="btn btn-sm" aria-label={`Zgłoś ${r.other.nickname}`} onClick={() => setRep({ kind: 'user', id: r.other.id, label: r.other.nickname })}><Flag size={14} /></button>
            <button className="btn btn-sm" aria-label={`Zablokuj ${r.other.nickname}`} onClick={() => confirm(`Zablokować ${r.other.nickname}? Zniknie z ekipy i nie zaprosi Cię ponownie.`) && act(() => blockUser(r.other.id).then(() => ({ error: null }), (e: Error) => ({ error: { message: e.message } })), 'Zablokowany')}><Ban size={14} /></button>
            <button className="btn btn-sm btn-danger" aria-label={`Usuń ${r.other.nickname}`} onClick={() => confirm(`Usunąć ${r.other.nickname} z ekipy?`) && act(() => supabase.from('friendships').delete().eq('id', r.id), 'Usunięto')}><UserMinus size={14} /></button>
          </div>
        ))}
      </section>

      {outgoing.length > 0 && (
        <section className="space-y-2">
          <div className="label px-1">Wysłane</div>
          {outgoing.map((r) => (
            <div key={r.id} className="glass flex items-center gap-3 p-3 opacity-70">
              <Dot p={r.other} /><span className="flex-1">{r.other.nickname}</span><span className="text-xs">czeka…</span>
            </div>
          ))}
        </section>
      )}
      <ReportSheet target={rep} onClose={() => setRep(null)} />
    </div>
  )
}
