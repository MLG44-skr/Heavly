import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './auth'
import type { Drink, Session } from '../lib/types'
import { isNetworkError } from '../lib/net'
import { drinkStreak, localDateStr, longestDrinkStreak, longestSoberStreak, soberStreak } from '../lib/dates'

export type DrinkInput = Omit<Drink, 'id' | 'user_id' | 'session_id'>

interface StoreCtx {
  sessions: Session[]
  active: Session | null
  loading: boolean
  error: string | null
  pendingCount: number // drinki czekające na wysłanie (offline)
  reload: () => Promise<void>
  streak: number // trzeźwość (obecnie ukryta w UI)
  record: number
  drinkStreak: number // główny streak
  drinkRecord: number
  startSession: (title?: string, startedAt?: Date, endedAt?: Date | null, partyId?: string | null) => Promise<string>
  updateSession: (id: string, patch: { title?: string; started_at?: string; ended_at?: string | null; party_id?: string | null; hangover?: number | null }) => Promise<void>
  endSession: (id: string) => Promise<void>
  deleteSession: (id: string) => Promise<void>
  addDrink: (sessionId: string, d: DrinkInput) => Promise<void>
  updateDrink: (id: string, d: Partial<DrinkInput>) => Promise<void>
  deleteDrink: (id: string) => Promise<void>
}
const Ctx = createContext<StoreCtx>(null as never)
export const useStore = () => useContext(Ctx)

const must = <T,>(r: { data: T; error: { message: string } | null }) => {
  if (r.error) throw new Error(r.error.message)
  return r.data
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const { auth, profile } = useAuth()
  const uid = auth?.user.id
  const [serverSessions, setSessions] = useState<Session[]>([])
  const [queue, setQueue] = useState<Drink[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!uid) { setSessions([]); setLoading(false); return }
    const cacheKey = `heavly:sessions:${uid}`
    if (!navigator.onLine) {
      const c = localStorage.getItem(cacheKey) // bez sieci nie czekamy na ponowienia zapytań
      if (c) { setSessions(JSON.parse(c) as Session[]); setError(null); setLoading(false); return }
    }
    try {
      const data = must(
        await supabase.from('sessions').select('*, drinks(*)').order('started_at', { ascending: false }),
      ) as Session[]
      setSessions(data)
      setError(null)
      localStorage.setItem(cacheKey, JSON.stringify(data))
    } catch (e) {
      const msg = (e as Error).message
      const cached = isNetworkError(msg) ? localStorage.getItem(cacheKey) : null
      if (cached) { setSessions(JSON.parse(cached) as Session[]); setError(null) } // offline: pokaż ostatni stan
      else setError(msg)
    } finally {
      setLoading(false)
    }
  }, [uid])

  useEffect(() => { void reload() }, [reload])

  // kolejka offline: trzymana w localStorage, żeby przeżyła zamknięcie apki
  const qKey = uid ? `heavly:queue:${uid}` : null
  useEffect(() => { try { setQueue(qKey ? JSON.parse(localStorage.getItem(qKey) ?? '[]') : []) } catch { setQueue([]) } }, [qKey])
  useEffect(() => { if (qKey) localStorage.setItem(qKey, JSON.stringify(queue)) }, [qKey, queue])

  const sessions = useMemo(
    () => serverSessions.map((s) => {
      const extra = queue.filter((q) => q.session_id === s.id && !s.drinks.some((d) => d.id === q.id))
      return extra.length ? { ...s, drinks: [...s.drinks, ...extra] } : s
    }),
    [serverSessions, queue],
  )

  const flush = useCallback(async () => {
    if (!queue.length || !navigator.onLine) return
    const rest: Drink[] = []
    for (const row of queue) {
      const r = await supabase.from('drinks').upsert(row, { onConflict: 'id' })
      if (r.error && isNetworkError(r.error.message)) rest.push(row) // spróbujemy później
    }
    setQueue(rest)
    await reload()
  }, [queue, reload])

  useEffect(() => {
    if (!queue.length) return
    void flush()
    const i = setInterval(() => void flush(), 15_000)
    const on = () => void flush()
    window.addEventListener('online', on)
    return () => { clearInterval(i); window.removeEventListener('online', on) }
  }, [queue.length, flush])

  const active = useMemo(() => sessions.find((s) => !s.ended_at) ?? null, [sessions])

  const { streak, record, dStreak, dRecord } = useMemo(() => {
    const days = new Set(sessions.filter((s) => s.drinks.length).map((s) => localDateStr(s.started_at)))
    const first = localDateStr(profile?.created_at ?? new Date())
    const today = localDateStr(new Date())
    return { streak: soberStreak(days, today, first), record: longestSoberStreak(days, today, first), dStreak: drinkStreak(days, today), dRecord: longestDrinkStreak(days) }
  }, [sessions, profile])

  const api: StoreCtx = {
    sessions, active, loading, error, pendingCount: queue.length, reload, streak, record, drinkStreak: dStreak, drinkRecord: dRecord,
    async startSession(title = 'Melanż', startedAt = new Date(), endedAt = null, partyId = null) {
      const row = must(await supabase.from('sessions').insert({
        user_id: uid, title, started_at: startedAt.toISOString(), ended_at: endedAt?.toISOString() ?? null, party_id: partyId,
      }).select('id').single())
      await reload()
      return (row as { id: string }).id
    },
    async updateSession(id, patch) { must(await supabase.from('sessions').update(patch).eq('id', id)); await reload() },
    async endSession(id) { must(await supabase.from('sessions').update({ ended_at: new Date().toISOString() }).eq('id', id)); await reload() },
    async deleteSession(id) {
      // kasowanie wiersza sesji usuwa wpisy o zdjęciach (cascade), pliki w Storage sprzątamy sami
      const { data: ph } = await supabase.from('photos').select('path').eq('session_id', id)
      if (ph?.length) await supabase.storage.from('photos').remove(ph.map((p: { path: string }) => p.path))
      must(await supabase.from('sessions').delete().eq('id', id))
      await reload()
    },
    async addDrink(sessionId, d) {
      const row = { ...d, id: crypto.randomUUID(), session_id: sessionId, user_id: uid } as Drink
      const r = await supabase.from('drinks').insert(row)
      if (r.error) {
        if (!isNetworkError(r.error.message)) throw new Error(r.error.message)
        setQueue((q) => [...q, row]) // offline: zapisz lokalnie, wyślemy po powrocie sieci
        return
      }
      await reload()
    },
    async updateDrink(id, d) { must(await supabase.from('drinks').update(d).eq('id', id)); await reload() },
    async deleteDrink(id) { must(await supabase.from('drinks').delete().eq('id', id)); await reload() },
  }
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}
