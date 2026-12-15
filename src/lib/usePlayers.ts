import { useCallback, useState } from 'react'

const K_PLAYERS = 'heavly:players'
const K_SOFT = 'heavly:soft'

const read = <T,>(k: string, d: T): T => { try { const v = localStorage.getItem(k); return v ? (JSON.parse(v) as T) : d } catch { return d } }

/** Gracze i tryb "woda" zapamiętane lokalnie (gry działają bez serwera). */
export function useGameSettings(defaultFirst?: string) {
  const [players, setPlayersState] = useState<string[]>(() => {
    const p = read<string[]>(K_PLAYERS, [])
    return p.length ? p : defaultFirst ? [defaultFirst] : []
  })
  const [soft, setSoftState] = useState<boolean>(() => read(K_SOFT, false))

  const setPlayers = useCallback((p: string[]) => { setPlayersState(p); localStorage.setItem(K_PLAYERS, JSON.stringify(p)) }, [])
  const setSoft = useCallback((v: boolean) => { setSoftState(v); localStorage.setItem(K_SOFT, JSON.stringify(v)) }, [])
  return { players, setPlayers, soft, setSoft }
}
