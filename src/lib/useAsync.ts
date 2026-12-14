import { useCallback, useEffect, useRef, useState } from 'react'

export function useAsync<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const ref = useRef(fn)
  ref.current = fn
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    try { setData(await ref.current()); setError(null) } catch (e) { setError((e as Error).message) } finally { setLoading(false) }
  }, deps)
  useEffect(() => { void run() }, [run])
  return { data, error, loading, reload: run }
}
