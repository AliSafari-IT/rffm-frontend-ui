import { render } from '@testing-library/react'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { vi } from 'vitest'
import { routes } from '../routes'

export type Answer = [status: number, body?: unknown]

/** Answers "METHOD /path" with a status and JSON. Everything else is signed out or empty. */
export function fakeApi(answers: Record<string, Answer | ((body: unknown) => Answer)>) {
  const calls: string[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${url.replace('/api', '')}`
    calls.push(key)
    const empty: Answer = key.includes('/passkeys')
      ? [200, { passkeys: [] }]
      : key === 'GET /programs'
        ? [200, []]
        : [401, {}]
    const answer = answers[key] ?? empty
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined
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
