import { useCallback, useEffect, useState } from 'react'
import { api } from './api'
import { useAuth } from '../store/auth'

/** Small data-loading hook: refetches when the path or the logged-in user changes. */
export function useFetch<T>(path: string | null) {
  const token = useAuth((s) => s.token)
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!!path)
  const [nonce, setNonce] = useState(0)

  useEffect(() => {
    if (!path) return
    let alive = true
    setLoading(true)
    setError(null)
    api<T>(path)
      .then((d) => alive && setData(d))
      .catch((e: Error) => alive && setError(e.message))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [path, token, nonce])

  const reload = useCallback(() => setNonce((n) => n + 1), [])
  return { data, error, loading, reload }
}
