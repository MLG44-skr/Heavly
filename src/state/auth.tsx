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
  emergencyPhone: string | null
  recovery: boolean // użytkownik wszedł z linku „zapomniałem hasła”
  endRecovery: () => void
  refreshProfile: () => Promise<void>
}
const Ctx = createContext<AuthCtx>(null as never)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<AuthSession | null>(null)
  const [loading, setLoading] = useState(true)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [body, setBody] = useState<BodyStats | null>(null)
  const [emergencyPhone, setEmergencyPhone] = useState<string | null>(null)
  const [recovery, setRecovery] = useState(false)

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setAuth(data.session)).catch(() => setAuth(null)).finally(() => setLoading(false))
    const { data: sub } = supabase.auth.onAuthStateChange((e, s) => { if (e === 'PASSWORD_RECOVERY') setRecovery(true); setAuth(s) })
    return () => sub.subscription.unsubscribe()
  }, [])

  const uid = auth?.user.id
  const refreshProfile = useCallback(async () => {
    if (!uid) { setProfile(null); setBody(null); setEmergencyPhone(null); return }
    const [p, b] = await Promise.all([
      supabase.from('profiles').select('*').eq('id', uid).single(),
      supabase.from('body_stats').select('*').eq('user_id', uid).maybeSingle(),
    ])
    let prof = (p.data as Profile) ?? null
    if (!prof && !p.error) {
      // konto z czasów sprzed migracji: dorabiamy profil (polityka profiles_insert z 0003)
      const nick = String(auth?.user.user_metadata?.nickname || auth?.user.email?.split('@')[0] || 'gracz').slice(0, 20)
      const ins = await supabase.from('profiles').insert({ id: uid, nickname: nick }).select('*').single()
      prof = (ins.data as Profile) ?? null
    }
    setProfile(prof)
    const w = b.data?.weight_kg, s = b.data?.sex as Sex | null | undefined
    setBody(w && s ? { weightKg: Number(w), sex: s } : null)
    setEmergencyPhone((b.data?.emergency_phone as string | null) ?? null)
  }, [uid, auth])

  useEffect(() => { void refreshProfile() }, [refreshProfile])

  return <Ctx.Provider value={{ auth, loading, profile, body, emergencyPhone, recovery, endRecovery: () => setRecovery(false), refreshProfile }}>{children}</Ctx.Provider>
}
