import { API_BASE_URL } from '../config'

export interface User {
  id: string
  email: string
  roles: string[]
}

export interface Computer {
  id: string
  name: string
  created_at: string
  last_seen_at: string | null
}

export const OFFLINE = 'The RFFM server is not available right now. Please try again later.'

export class ApiError extends Error {
  /** The HTTP status, or 0 when there was no usable answer. */
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  let data: unknown
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'same-origin',
      headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    // Without an API, the web server can answer with the page itself: that is not JSON.
    data = response.status === 204 ? undefined : await response.json()
  } catch {
    throw new ApiError(OFFLINE, 0)
  }
  if (!response.ok) {
    const detail = (data as { detail?: unknown } | null)?.detail
    const message = typeof detail === 'string' ? detail : 'That did not work. Please try again.'
    throw new ApiError(response.status >= 500 ? OFFLINE : message, response.status)
  }
  return data as T
}

export const api = {
  me: () => call<User>('GET', '/me'),
  users: () => call<User[]>('GET', '/users'),
  setModeler: (id: string, modeler: boolean) =>
    call<User>('PUT', `/users/${id}/modeler`, { modeler }),
  computers: () => call<Computer[]>('GET', '/runners'),
  linkComputer: (name: string) => call<Computer & { token: string }>('POST', '/runners', { name }),
  unlinkComputer: (id: string) => call<void>('DELETE', `/runners/${id}`),
}

export const isAdmin = (user: User) => user.roles.includes('admin')
export const isModeler = (user: User) => isAdmin(user) || user.roles.includes('modeler')
