import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'

export function useDebounced<T>(value: T, ms = 300): T {
  const [v, setV] = useState(value)
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms)
    return () => clearTimeout(t)
  }, [value, ms])
  return v
}

/** Search text + page kept in the URL, so Back returns to the same results. */
export function useListState() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const page = Number(params.get('page') ?? '1') || 1
  const set = (next: { q?: string; page?: number }) => {
    const p = new URLSearchParams(params)
    if (next.q !== undefined) { if (next.q) p.set('q', next.q); else p.delete('q'); p.delete('page') }
    if (next.page !== undefined) { if (next.page > 1) p.set('page', String(next.page)); else p.delete('page') }
    setParams(p, { replace: true })
  }
  return { q, page, params, set }
}
