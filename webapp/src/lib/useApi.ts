'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import type { QueryLog } from './db'

export interface ApiState<T> {
  data: T | null
  error: string | null
  loading: boolean
  reload: () => Promise<void>
  queries: QueryLog
}

/** GET a JSON endpoint. API responses may include `_queries` (the SQL that produced them). */
export function useApi<T = any>(url: string | null): ApiState<T> {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(!!url)
  const [queries, setQueries] = useState<QueryLog>([])
  const urlRef = useRef(url)
  urlRef.current = url

  const load = useCallback(async () => {
    const target = urlRef.current
    if (!target) return
    setLoading(true)
    try {
      const res = await fetch(target, { cache: 'no-store' })
      const json = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`)
      if (target !== urlRef.current) return
      setQueries(json._queries || [])
      setData(json)
      setError(null)
    } catch (e: any) {
      setError(e.message)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [url, load])

  return { data, error, loading, reload: load, queries }
}

/** POST/PUT/DELETE helper that throws the API's error message. */
export async function send<T = any>(url: string, method: 'POST' | 'PUT' | 'PATCH' | 'DELETE', body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`)
  return json
}
