import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { routes } from '../routes'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'] }
const eve = { id: 'e', email: 'eve@example.com', roles: [] as string[] }
const root = { id: 'r', email: 'root@example.com', roles: ['admin'] }
const laptop = {
  id: 'c1',
  name: 'Laptop',
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: null,
}

type Answer = [status: number, body?: unknown]

/** Answers "METHOD /path" with a status and JSON. Everything else is signed out or empty. */
function fakeApi(answers: Record<string, Answer | ((body: unknown) => Answer)>) {
  const calls: string[] = []
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const key = `${init.method ?? 'GET'} ${url.replace('/api', '')}`
    calls.push(key)
    const answer = answers[key] ?? (key.includes('/passkeys') ? [200, { passkeys: [] }] : [401, {}])
    const body = typeof init.body === 'string' ? JSON.parse(init.body) : undefined
    const [status, data] = typeof answer === 'function' ? answer(body) : answer
    return new Response(status === 204 ? null : JSON.stringify(data), { status })
  })
  return calls
}

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

afterEach(() => vi.unstubAllGlobals())

describe('sign-in', () => {
  it('signs in with a code and opens the page that was asked for', async () => {
    let signedIn = false
    fakeApi({
      'GET /me': () => (signedIn ? [200, root] : [401, { detail: 'Please sign in.' }]),
      'GET /users': [200, [root]],
      'POST /auth/email/start': [202, { ok: true }],
      'POST /auth/email/verify': (body) => {
        expect(body).toMatchObject({ code: '123456' })
        signedIn = true
        return [200, { user: { id: root.id, email: root.email }, returnTo: '/' }]
      },
    })
    const router = open('/people')
    await userEvent.click(
      within(screen.getByRole('main')).queryByRole('link', { name: 'Sign in' }) ??
        (await within(screen.getByRole('main')).findByRole('link', { name: 'Sign in' })),
    )
    await userEvent.type(screen.getByLabelText('Email address'), root.email)
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }))
    await userEvent.type(await screen.findByLabelText('6-digit code'), '123456')
    await userEvent.click(screen.getByRole('button', { name: 'Continue' }))
    expect(await screen.findByText('Admin, can run models')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/people')
  })

  it('does not follow a link to another website after signing in', async () => {
    fakeApi({ 'GET /me': [200, eve] })
    const router = open('/sign-in?next=//evil.example')
    await waitFor(() => expect(router.state.location.pathname).toBe('/account'))
  })

  it.each([
    ['is down', () => Promise.reject(new TypeError('failed'))],
    ['answers with the website', () => Promise.resolve(new Response('<!doctype html>'))],
    ['has a problem', () => Promise.resolve(new Response('{}', { status: 503 }))],
  ])('leaves the public pages alone when the API %s', async (_, fetch) => {
    vi.stubGlobal('fetch', fetch)
    const router = open('/calibration')
    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    await router.navigate('/sign-in')
    expect(await screen.findByRole('alert')).toHaveTextContent('not available right now')
    expect(screen.queryByRole('navigation', { name: 'Account' })).not.toBeInTheDocument()
  })
})

describe('account', () => {
  it('tells someone without a role to ask an admin, and sees the role once it is given', async () => {
    let roles: string[] = []
    fakeApi({ 'GET /me': () => [200, { ...eve, roles }], 'GET /runners': [200, []] })
    open('/account')
    expect(await screen.findByText(/an admin must first give you the role/)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Linked computers' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'People' })).not.toBeInTheDocument()
    roles = ['modeler']
    await userEvent.click(screen.getByRole('button', { name: 'Check again' }))
    expect(await screen.findByRole('heading', { name: 'Linked computers' })).toBeInTheDocument()
  })

  it('links a computer and shows its token until it is saved', async () => {
    const user = userEvent.setup()
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, []],
      'POST /runners': (body) => {
        expect(body).toEqual({ name: 'Laptop' })
        return [201, { ...laptop, token: 'rffm_secret' }]
      },
    })
    open('/account')
    await user.type(await screen.findByLabelText('Name of the computer'), 'Laptop')
    await user.click(screen.getByRole('button', { name: 'Link a computer' }))
    expect(await screen.findByText('rffm_secret')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy the token' }))
    expect(await screen.findByText('Copied.')).toBeInTheDocument()
    expect(await navigator.clipboard.readText()).toBe('rffm_secret')
    await user.click(screen.getByRole('button', { name: 'I saved it' }))
    expect(screen.queryByText('rffm_secret')).not.toBeInTheDocument()
    expect(screen.getByText('Laptop')).toBeInTheDocument()
  })

  it('asks before it unlinks a computer', async () => {
    const calls = fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, [laptop]],
      'DELETE /runners/c1': [204],
    })
    open('/account')
    await userEvent.click(await screen.findByRole('button', { name: 'Unlink Laptop' }))
    await userEvent.click(screen.getByRole('button', { name: 'Keep' }))
    expect(calls).not.toContain('DELETE /runners/c1')
    await userEvent.click(screen.getByRole('button', { name: 'Unlink Laptop' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, unlink' }))
    expect(await screen.findByText('No computers yet.')).toBeInTheDocument()
  })
})

describe('people', () => {
  it('lets an admin give the role modeler', async () => {
    fakeApi({
      'GET /me': [200, root],
      'GET /users': [200, [eve, root]],
      'PUT /users/e/modeler': (body) => {
        expect(body).toEqual({ modeler: true })
        return [200, { ...eve, roles: ['modeler'] }]
      },
    })
    open('/people')
    const role = await screen.findByRole('switch', { name: 'Modeler: eve@example.com' })
    expect(role).not.toBeChecked()
    await userEvent.click(role)
    await waitFor(() => expect(role).toBeChecked())
  })

  it('keeps the old value and says why when a change fails', async () => {
    fakeApi({
      'GET /me': [200, root],
      'GET /users': [200, [eve, root]],
      'PUT /users/e/modeler': [404, { detail: 'There is no user with this id.' }],
    })
    open('/people')
    const role = await screen.findByRole('switch', { name: 'Modeler: eve@example.com' })
    await userEvent.click(role)
    expect(await screen.findByRole('alert')).toHaveTextContent('There is no user with this id.')
    expect(role).not.toBeChecked()
  })

  it('is closed to everyone else', async () => {
    const calls = fakeApi({ 'GET /me': [200, ada] })
    open('/people')
    expect(await screen.findByText('Only an admin can see this page.')).toBeInTheDocument()
    expect(calls).not.toContain('GET /users')
  })
})
