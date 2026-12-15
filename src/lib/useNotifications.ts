import { useEffect, useRef, useState } from 'react'
import { notify } from './notify'
import { useLocation } from 'react-router-dom'
import { supabase } from './supabase'

export interface Notifs { friends: number; map: number }

/** Liczniki do znaczników na zakładkach: zaproszenia do ekipy i nowe lokalizacje znajomych. */
export function useNotifications(uid: string | undefined): Notifs {
  const [n, setN] = useState<Notifs>({ friends: 0, map: 0 })
  const prev = useRef<Notifs | null>(null) // null = pierwszy odczyt, wtedy nie powiadamiamy
  const { pathname } = useLocation()
  const seenKey = `heavly:map-seen:${uid}`

  // wejście na mapę = zobaczone
  useEffect(() => {
    if (pathname.endsWith('/map') && uid) { localStorage.setItem(seenKey, new Date().toISOString()); setN((x) => ({ ...x, map: 0 })) }
  }, [pathname, uid, seenKey])

  useEffect(() => {
    if (!uid) return
    let dead = false
    const tick = async () => {
      if (!navigator.onLine) return
      const since = localStorage.getItem(seenKey) ?? new Date(Date.now() - 3 * 3_600_000).toISOString()
      const [f, m] = await Promise.all([
        supabase.from('friendships').select('id', { count: 'exact', head: true }).eq('addressee', uid).eq('status', 'pending'),
        supabase.from('locations').select('id', { count: 'exact', head: true }).neq('user_id', uid).gt('created_at', since),
      ])
      if (dead) return
      const next = { friends: f.count ?? 0, map: pathname.endsWith('/map') ? 0 : (m.count ?? 0) }
      if (prev.current) {
        if (next.friends > prev.current.friends) void notify('Heavly', 'Nowe zaproszenie do ekipy', 'friend-req', './friends')
        if (next.map > prev.current.map) void notify('Heavly', 'Znajomy wysłał lokalizację', 'friend-loc', './map')
      }
      prev.current = next
      setN(next)
    }
    void tick()
    const i = setInterval(() => void tick(), 30_000)
    return () => { dead = true; clearInterval(i) }
  }, [uid, seenKey, pathname])

  return n
}
