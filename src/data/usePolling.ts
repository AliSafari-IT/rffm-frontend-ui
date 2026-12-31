import { useCallback, useEffect, useState } from 'react'
import { ApiError } from './api'
import { useSession } from './session'

export const POLL_MS = 3000

/** For what only changes on this page: loads again only after a lost connection. */
export const once = () => false

/**
 * Loads data, and loads it again every few seconds while `goOn` says so. After a failure that can
 * pass, such as no connection, it keeps trying and leaves the last data on the page.
 * `load` and `goOn` must stay the same between renders.
 */
export function usePolling<T>(load: () => Promise<T>, goOn: (data: T) => boolean) {
  const { refresh } = useSession()
  const [data, setData] = useState<T>()
  const [error, setError] = useState('')
  const [turn, setTurn] = useState(0)
  const reload = useCallback(() => setTurn((n) => n + 1), [])

  useEffect(() => {
    let stopped = false
    let timer: ReturnType<typeof setTimeout> | undefined
    async function next() {
      let again: boolean
      try {
        const fresh = await load()
        if (stopped) return
        setData(fresh)
        setError('')
        again = goOn(fresh)
      } catch (problem) {
        if (stopped) return
        setError(problem instanceof Error ? problem.message : String(problem))
        const status = problem instanceof ApiError ? problem.status : 0
        again = status === 0 || status >= 500
        // Signed out, or the role was taken away: the page must follow.
        if (status === 401 || status === 403) void refresh()
      }
      if (again) timer = setTimeout(() => void next(), POLL_MS)
    }
    void next()
    return () => {
      stopped = true
      clearTimeout(timer)
    }
  }, [load, goOn, turn, refresh])

  return { data, error, reload }
}
