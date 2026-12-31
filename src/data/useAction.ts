import { useCallback, useState } from 'react'
import { ApiError, type FieldError } from './api'
import { useSession } from './session'

/** Runs a call to the API: keeps track of whether it is busy, and of the errors to show. */
export function useAction() {
  const { refresh } = useSession()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [problems, setProblems] = useState<FieldError[]>([])
  const run = useCallback(
    async (action: () => Promise<void>) => {
      setBusy(true)
      setError('')
      setProblems([])
      try {
        await action()
      } catch (problem) {
        setError(problem instanceof Error ? problem.message : String(problem))
        if (problem instanceof ApiError) setProblems(problem.errors)
        // Signed out, or a role was taken away: the page must follow.
        if (problem instanceof ApiError && [401, 403].includes(problem.status)) await refresh()
      } finally {
        setBusy(false)
      }
    },
    [refresh],
  )
  return { busy, error, problems, run }
}
