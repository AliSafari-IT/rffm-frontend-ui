import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, ApiError } from '../data/api'
import { SessionContext, type Session } from '../data/session'

type State = Pick<Session, 'status' | 'user'>

async function whoIsSignedIn(): Promise<State> {
  try {
    return { status: 'ready', user: await api.me() }
  } catch (error) {
    const signedOut = error instanceof ApiError && error.status === 401
    return { status: signedOut ? 'ready' : 'offline', user: null }
  }
}

/** Asks the API once who is signed in, and shares the answer with all pages. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ status: 'loading', user: null })
  useEffect(() => void whoIsSignedIn().then(setState), [])
  const refresh = useCallback(async () => setState(await whoIsSignedIn()), [])
  const session = useMemo(() => ({ ...state, refresh }), [state, refresh])
  return <SessionContext value={session}>{children}</SessionContext>
}
