import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from './auth'
import type { Drink, Session } from '../lib/types'
import { drinkStreak, localDateStr, longestDrinkStreak, longestSoberStreak, soberStreak } from '../lib/dates'

export type DrinkInput = Omit<Drink, 'id' | 'user_id' | 'session_id'>

interface StoreCtx {
  sessions: Session[]
  active: Session | null
  loading: boolean
  error: string | null
  reload: () => Promise<void>
  streak: number // trzeźwość (obecnie ukryta w UI)
  record: number
  drinkStreak: number // główny streak
  drinkRecord: number
  startSession: (title?: string, startedAt?: Date, endedAt?: Date | null, partyId?: string | null) => Promise<string>
  updateSession: (id: string, patch: { title?: string; started_at?: string; ended_at?: string | null; party_id?: string | null }) => Promise<void>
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
  const [sessions, setSessions] = useState<Session[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const reload = useCallback(async () => {
    if (!uid) { setSessions([]); setLoading(false); return }
    try {
      const data = must(
        await supabase.from('sessions').select('*, drinks(*)').order('started_at', { ascending: false }),
      ) as Session[]
      setSessions(data)
      setError(null)
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }, [uid])

  useEffect(() => { void reload() }, [reload])

  const active = useMemo(() => sessions.find((s) => !s.ended_at) ?? null, [sessions])

  const { streak, record, dStreak, dRecord } = useMemo(() => {
    const days = new Set(sessions.filter((s) => s.drinks.length).map((s) => localDateStr(s.started_at)))
    const first = localDateStr(profile?.created_at ?? new Date())
    const today = localDateStr(new Date())
    return { streak: soberStreak(days, today, first), record: longestSoberStreak(days, today, first), dStreak: drinkStreak(days, today), dRecord: longestDrinkStreak(days) }
  }, [sessions, profile])

  const api: StoreCtx = {
    sessions, active, loading, error, reload, streak, record, drinkStreak: dStreak, drinkRecord: dRecord,
    async startSession(title = 'Melanż', startedAt = new Date(), endedAt = null, partyId = null) {
      const row = must(await supabase.from('sessions').insert({
        user_id: uid, title, started_at: startedAt.toISOString(), ended_at: endedAt?.toISOString() ?? null, party_id: partyId,
      }).select('id').single())
      await reload()
      return (row as { id: string }).id
    },
    async updateSession(id, patch) { must(await supabase.from('sessions').update(patch).eq('id', id)); await reload() },
    async endSession(id) { must(await supabase.from('sessions').update({ ended_at: new Date().toISOString() }).eq('id', id)); await reload() },
    async deleteSession(id) { must(await supabase.from('sessions').delete().eq('id', id)); await reload() },
    async addDrink(sessionId, d) { must(await supabase.from('drinks').insert({ ...d, session_id: sessionId, user_id: uid })); await reload() },
    async updateDrink(id, d) { must(await supabase.from('drinks').update(d).eq('id', id)); await reload() },
    async deleteDrink(id) { must(await supabase.from('drinks').delete().eq('id', id)); await reload() },
  }
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}
