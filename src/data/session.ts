import { createContext, useContext } from 'react'
import type { User } from './api'

export interface Session {
  /** "offline" means that the API does not answer. The public pages work without it. */
  status: 'loading' | 'offline' | 'ready'
  user: User | null
  refresh: () => Promise<void>
}

export const SessionContext = createContext<Session>({
  status: 'loading',
  user: null,
  refresh: async () => {},
})

export const useSession = () => useContext(SessionContext)
