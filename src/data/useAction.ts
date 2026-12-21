import { useCallback, useState } from 'react'
import { ApiError } from './api'
import { useSession } from './session'

/** Runs a call to the API: keeps track of whether it is busy, and of the error to show. */
export function useAction() {
  const { refresh } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true)
      setError('')
      try {
        await action()
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : String(problem))
        // Signed out, or a role was taken away: the page must follow.
        if (problem instanceof ApiError && [401, 403].includes(problem.status)) await refresh()
      } finally {
        setBusy(false)
      }
    },
    [refresh],
  )
  return { busy, error, run }
}
