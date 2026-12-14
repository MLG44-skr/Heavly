import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session as AuthSession } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import type { Profile } from '../lib/types'
import type { BodyStats, Sex } from '../lib/alcohol'

interface AuthCtx {
  auth: AuthSession | null
  loading: boolean
  profile: Profile | null
  body: BodyStats | null // null = profil nie uzupełniony → brak promili
  refreshProfile: () => Promise<void>
}
const Ctx = createContext<AuthCtx>(null as never)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [body, setBody] = useState<BodyStats | null>(null)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => { setAuth(data.session); setLoading(false) })
    const { data: sub } = supabase.auth.onAuthStateChange((_e, s) => setAuth(s))
    return () => sub.subscription.unsubscribe()
  }, [])

  const uid = auth?.user.id
  const refreshProfile = useCallback(async () => {
    if (!uid) { setProfile(null); setBody(null); return }
    const [p, b] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).single(),
      supabase.from('body_stats').select('*').eq('user_id', uid).maybeSingle(),
    ])
    setProfile((p.data as Profile) ?? null)
    const w = b.data?.weight_kg, s = b.data?.sex as Sex | null | undefined
    setBody(w && s ? { weightKg: Number(w), sex: s } : null)
  }, [uid])

  useEffect(() => { void refreshProfile() }, [refreshProfile])

  return <Ctx.Provider value={{ auth, loading, profile, body, refreshProfile }}>{children}</Ctx.Provider>
}
