import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ArrowLeft, Ban, Copy, Flag, LogOut, QrCode as QrIcon, UserPlus } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useStore } from '../state/store'
import { useToast } from '../state/toast'
import { useAsync } from '../lib/useAsync'
import { fmtG } from '../lib/stats'
import { Avatar } from '../components/Avatar'
import { Empty, Sheet, Spinner } from '../components/ui'
import { QrCode } from '../components/QrCode'
import { partyLink } from '../lib/partyLink'
import { ReportSheet } from '../components/ReportSheet'
import { blockUser, type ReportKind } from '../lib/moderation'
import type { Profile } from '../lib/types'
import { PhotoGrid } from '../components/PhotoGrid'
import { useJoinSession } from './Party'
import type { Party, PartyRow } from '../lib/types'

const ago = (iso: string | null) => {
  if (!iso) return 'jeszcze nic'
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000)
  return m < 1 ? 'przed chwilą' : m < 60 ? `${m} min temu` : `${Math.floor(m / 60)} h temu`
}

export default function PartyDetail() {
  const { id } = useParams()
  const { auth } = useAuth()
  const { active } = useStore()
  const toast = useToast()
  const nav = useNavigate()
  const joinSession = useJoinSession()
  const [qr, setQr] = useState(false)
  const [rep, setRep] = useState<{ kind: ReportKind; id: string; label: string } | null>(null)
  const [inviting, setInviting] = useState(false)

  const { data, loading, error, reload } = useAsync(async () => {
    const [p, b] = await Promise.all([
      supabase.from('parties').select('*').eq('id', id!).single(),
      supabase.rpc('party_board', { p_party: id }),
    ])
    if (p.error) throw p.error
    if (b.error) throw b.error
    const rows = ((b.data ?? []) as PartyRow[]).map((r) => ({ ...r, units: Number(r.units) }))
    return { party: p.data as Party, rows }
  }, [id])

  // live: odświeżanie co 10 s, dopóki impreza trwa
  useEffect(() => {
    if (!data || data.party.ended_at) return
    const i = setInterval(() => void reload(), 10_000)
    return () => clearInterval(i)
  }, [data, reload])

  if (loading) return <Spinner />
  if (error || !data) return <Empty>Nie masz dostępu do tej imprezy. <Link to="/party" className="text-gold-400 underline">Wróć</Link></Empty>

  const { party, rows } = data
  const me = auth!.user.id
  const isHost = party.host === me
  const live = !party.ended_at
  const sorted = [...rows].sort((a, b) => b.units - a.units)
  const max = Math.max(1, ...rows.map((r) => r.units))
  const attached = active?.party_id === party.id

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <Link to="/party" className="btn btn-sm" aria-label="Wstecz"><ArrowLeft size={16} /></Link>
        <button className="btn btn-sm btn-danger" onClick={async () => {
          if (!confirm('Opuścić imprezę?')) return
          await supabase.from('party_members').delete().eq('party_id', party.id).eq('user_id', me)
          toast('Wyszedłeś'); nav('/party')
        }}><LogOut size={14} /> Wyjdź</button>
      </div>

      <section className="glass rise p-5 text-center">
        <div className="flex items-center justify-center gap-2">{live && <span className="live-dot" />}<h1 className="font-display text-2xl font-semibold">{party.title}</h1></div>
        <div className="text-sm text-[#8d8da3]">{rows.length} osób · {live ? 'trwa' : 'zakończona'}</div>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <button className="btn btn-sm btn-primary" onClick={() => setQr(true)}><QrIcon size={14} /> Pokaż QR</button>
          {live && <button className="btn btn-sm" onClick={() => setInviting(true)}><UserPlus size={14} /> Dodaj ekipę</button>}
          <button className="btn btn-sm" onClick={async () => {
            const text = `Dołącz do imprezy „${party.title}” w Heavly: ${partyLink(party.invite_code)} (kod: ${party.invite_code})`
            if (navigator.share) { try { await navigator.share({ text }); return } catch { /* anulowano */ } }
            await navigator.clipboard.writeText(text); toast('Link skopiowany')
          }}><Copy size={14} /> <b className="tracking-widest">{party.invite_code}</b></button>
        </div>
      </section>

      {live && !attached && (
        <button className="btn btn-primary w-full" onClick={async () => {
          try { const sid = await joinSession(party); toast('Twoje drinki liczą się do imprezy'); nav(`/s/${sid}`) } catch (e) { toast((e as Error).message, 'error') }
        }}>{active ? 'Podepnij mój melanż do imprezy' : 'Zacznij melanż na tej imprezie'}</button>
      )}
      {live && attached && <Link to={`/s/${active!.id}`} className="btn btn-primary w-full">Dodaj drinka</Link>}

      <section className="glass divide-y divide-white/5">
        {sorted.map((r, i) => (
          <div key={r.user_id} className="flex items-center gap-3 p-3" style={r.user_id === me ? { background: 'rgba(245,184,75,.06)' } : undefined}>
            <div className="font-display w-7 text-center text-lg">{['🥇', '🥈', '🥉'][i] ?? i + 1}</div>
            <Avatar nickname={r.nickname} color={r.color} url={r.avatar_url} size={36} />
            <div className="min-w-0 flex-1">
              <div className="flex justify-between"><span className="truncate font-medium">{r.user_id === me ? 'Ty' : r.nickname}{r.live && <span className="live-dot ml-2 inline-block" />}</span><b>{fmtG(r.units)}</b></div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full" style={{ width: `${(r.units / max) * 100}%`, background: 'linear-gradient(90deg,#ffd98f,#e8962a)', transition: 'width .6s' }} /></div>
              <div className="mt-1 text-[11px] text-[#8d8da3]">{r.drinks} drinków · ostatni: {ago(r.last_drink)}</div>
            </div>
            {r.user_id !== me && (
              <div className="flex flex-col gap-1">
                <button className="text-[#8d8da3]" aria-label={`Zgłoś ${r.nickname}`} onClick={() => setRep({ kind: 'user', id: r.user_id, label: r.nickname })}><Flag size={14} /></button>
                <button className="text-[#8d8da3]" aria-label={`Zablokuj ${r.nickname}`} onClick={async () => { if (!confirm(`Zablokować ${r.nickname}?`)) return; try { await blockUser(r.user_id); toast('Zablokowany'); void reload() } catch (e) { toast((e as Error).message, 'error') } }}><Ban size={14} /></button>
              </div>
            )}
          </div>
        ))}
      </section>
      {live && <p className="px-2 text-center text-xs text-[#8d8da3]">Ranking odświeża się sam. Nie ścigaj się ponad siły, woda też się liczy 💧</p>}

      <PhotoGrid partyId={party.id} title="Galeria imprezy" canAdd={live} />

      <Sheet open={qr} onClose={() => setQr(false)} title={party.title}>
        <div className="space-y-3 text-center">
          <QrCode value={partyLink(party.invite_code)} />
          <p className="text-sm text-[#b8b8c8]">Niech znajomi zeskanują to aparatem w telefonie albo w Heavly (Imprezy → Kod / QR).</p>
          <div className="font-display text-2xl tracking-[.3em] text-gold-300">{party.invite_code}</div>
        </div>
      </Sheet>
      <ReportSheet target={rep} onClose={() => setRep(null)} />
      <InviteSheet open={inviting} onClose={() => setInviting(false)} partyId={party.id} memberIds={rows.map((r) => r.user_id)} onAdded={() => void reload()} />

      {isHost && live && (
        <button className="btn w-full" onClick={async () => {
          if (!confirm('Zakończyć imprezę dla wszystkich?')) return
          const { error } = await supabase.from('parties').update({ ended_at: new Date().toISOString() }).eq('id', party.id)
          if (error) return toast(error.message, 'error')
          toast('Impreza zakończona'); void reload()
        }}><Flag size={16} /> Zakończ imprezę</button>
      )}
    </div>
  )
}

/** Dodaje do imprezy ludzi z mojej ekipy, od razu widzą ją na swojej liście. */
function InviteSheet({ open, onClose, partyId, memberIds, onAdded }: { open: boolean; onClose: () => void; partyId: string; memberIds: string[]; onAdded: () => void }) {
  const { auth } = useAuth()
  const toast = useToast()
  const me = auth!.user.id
  const { data, loading, reload } = useAsync(async () => {
    if (!open) return [] as Profile[]
    const { data: fr, error } = await supabase.from('friendships').select('requester,addressee').eq('status', 'accepted')
    if (error) throw error
    const ids = (fr ?? []).map((f) => (f.requester === me ? f.addressee : f.requester) as string)
    if (!ids.length) return [] as Profile[]
    const { data: ps } = await supabase.from('profiles').select('*').in('id', ids)
    return (ps ?? []) as Profile[]
  }, [open, me])
  const free = (data ?? []).filter((p) => !memberIds.includes(p.id))
  return (
    <Sheet open={open} onClose={onClose} title="Dodaj ekipę do imprezy">
      {loading ? <Spinner /> : !free.length ? <Empty>Wszyscy z Twojej ekipy już tu są (albo nikogo jeszcze nie masz).</Empty> : (
        <div className="divide-y divide-white/5">
          {free.map((p) => (
            <div key={p.id} className="flex items-center gap-3 py-2">
              <Avatar nickname={p.nickname} color={p.color} url={p.avatar_url} size={36} />
              <div className="flex-1 truncate font-medium">{p.nickname}</div>
              <button className="btn btn-sm btn-primary" onClick={async () => {
                const { error } = await supabase.rpc('party_add_friend', { p_party: partyId, p_user: p.id })
                if (error) return toast(error.message, 'error')
                toast(`${p.nickname} dodany`); onAdded(); void reload()
              }}>Dodaj</button>
            </div>
          ))}
        </div>
      )}
    </Sheet>
  )
}
