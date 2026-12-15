import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PartyPopper, Plus, QrCode as QrIcon, Ticket } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../state/auth'
import { useStore } from '../state/store'
import { useToast } from '../state/toast'
import { useAsync } from '../lib/useAsync'
import { Empty, Sheet, Spinner } from '../components/ui'
import { Scanner } from '../components/Scanner'
import { parsePartyCode } from '../lib/partyLink'
import type { Party } from '../lib/types'

/** Podpina aktywny melanż do imprezy albo startuje nowy już z imprezą. */
export function useJoinSession() {
  const { active, startSession, updateSession } = useStore()
  return async (party: Party) => {
    if (active) {
      if (active.party_id !== party.id) await updateSession(active.id, { party_id: party.id })
      return active.id
    }
    return startSession(party.title, new Date(), null, party.id)
  }
}

export default function PartyList() {
  const { auth } = useAuth()
  const toast = useToast()
  const nav = useNavigate()
  const [creating, setCreating] = useState(false)
  const [joining, setJoining] = useState(false)
  const [title, setTitle] = useState('')
  const [code, setCode] = useState('')
  const [scanning, setScanning] = useState(false)

  const { data, loading, reload } = useAsync(async () => {
    const { data, error } = await supabase.from('parties').select('*').order('started_at', { ascending: false }).limit(30)
    if (error) throw error
    return data as Party[]
  }, [auth?.user.id])

  const create = async () => {
    const { data: p, error } = await supabase.from('parties').insert({ host: auth!.user.id, title: title.trim() || 'Impreza' }).select('id').single()
    if (error) return toast(error.message, 'error')
    setCreating(false); setTitle(''); toast('Impreza gotowa. Rzuć kod ekipie'); await reload(); nav(`/party/${p.id}`)
  }
  const join = async (raw = code) => {
    const parsed = parsePartyCode(raw)
    if (!parsed) return toast('To nie wygląda na kod imprezy', 'error')
    const { data: id, error } = await supabase.rpc('join_party', { code: parsed })
    if (error) return toast(error.message, 'error')
    setJoining(false); setScanning(false); setCode(''); toast('Jesteś na imprezie'); nav(`/party/${id}`)
  }

  if (loading) return <Spinner />
  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <button className="btn btn-primary flex-1" onClick={() => setCreating(true)}><Plus size={18} /> Nowa impreza</button>
        <button className="btn" onClick={() => setJoining(true)}><Ticket size={18} /> Kod / QR</button>
      </div>
      {!data?.length && <Empty>Brak imprez. Załóż pierwszą i rzuć kod ekipie.</Empty>}
      {data?.map((p) => (
        <Link key={p.id} to={`/party/${p.id}`} className="glass flex items-center gap-3 p-4">
          <PartyPopper className="text-gold-400" />
          <div className="flex-1"><div className="font-medium">{p.title}</div><div className="text-xs text-[#8d8da3]">{new Date(p.started_at).toLocaleString('pl-PL', { dateStyle: 'medium', timeStyle: 'short' })} · {p.ended_at ? 'zakończona' : 'trwa'}</div></div>
          {!p.ended_at && <span className="live-dot" />}
        </Link>
      ))}
      <Sheet open={creating} onClose={() => setCreating(false)} title="Nowa impreza">
        <div className="space-y-4">
          <div><label className="label" htmlFor="pt">Nazwa</label><input id="pt" className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="np. Urodziny Kuby" /></div>
          <button className="btn btn-primary w-full" onClick={create}>Utwórz</button>
        </div>
      </Sheet>
      <Sheet open={joining} onClose={() => { setJoining(false); setScanning(false) }} title="Dołącz do imprezy">
        <div className="space-y-4">
          {scanning
            ? <Scanner qr onDetect={(v) => void join(v)} />
            : <button className="btn w-full" onClick={() => setScanning(true)}><QrIcon size={18} /> Zeskanuj kod QR</button>}
          <input className="input" placeholder="np. a1b2c3" value={code} onChange={(e) => setCode(e.target.value)} aria-label="Kod imprezy" autoCapitalize="none" />
          <button className="btn btn-primary w-full" disabled={code.trim().length < 4} onClick={() => void join()}>Dołącz</button>
        </div>
      </Sheet>
    </div>
  )
}
