import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { vi } from 'vitest'
import { routes } from '../routes'

export type Answer = [status: number, body?: unknown]

/** Answers "METHOD /path" with a status and JSON. Everything else is signed out or empty. */
export function fakeApi(answers: Record<string, Answer | ((body: unknown) => Answer)>) {
  const calls: string[] = []
  vi.stubGlobal('fetch', async (input: string | Request, init?: RequestInit) => {
    // The client of the API gives a Request, and the sign-in package an address.
    const { url, method = 'GET' } = typeof input === 'string' ? { ...init, url: input } : input
    const key = `${method} ${url.replace(window.location.origin, '').replace('/api', '')}`
    calls.push(key)
    const empty: Answer = key.includes('/passkeys')
      ? [200, { passkeys: [] }]
      : key === 'GET /programs'
        ? [200, []]
        : [401, {}]
    const answer = answers[key] ?? empty
    const text = input instanceof Request ? await input.text() : init?.body
    const body = typeof text === 'string' && text.startsWith('{') ? JSON.parse(text) : undefined
    const [status, data] = typeof answer === 'function' ? answer(body) : answer
    return new Response(status === 204 ? null : JSON.stringify(data), { status })
  })
  return calls
}

export function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}
