import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
// @ts-expect-error The website has no types of Node.js. A Request cannot read the File of jsdom.
import { File } from 'node:buffer'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, open } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'], status: 'approved' }
const eve = { id: 'e', email: 'eve@example.com', roles: [] as string[], status: 'none' }
const root = {
  id: 'r',
  email: 'root@example.com',
  roles: ['admin', 'modeler'],
  status: 'approved',
}
const laptop = {
  id: 'c1',
  name: 'Laptop',
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: null,
}

afterEach(() => {
  // First the page, or a part that just appeared asks the real network.
  cleanup()
  vi.unstubAllGlobals()
})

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
    expect(await screen.findByText(/Admin\. Modeler, can run models/)).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/people')
  })

  it('says so when signing out failed', async () => {
    fakeApi({ 'GET /me': [200, eve], 'POST /auth/logout': [503, { error: 'unavailable' }] })
    open('/')
    await userEvent.click(await screen.findByRole('button', { name: 'Sign out' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('still signed in')
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeEnabled()
    await userEvent.click(screen.getByRole('link', { name: 'Account' }))
    await waitFor(() => expect(screen.queryByText(/still signed in/)).not.toBeInTheDocument())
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
  it('lets someone ask for access, and sees when it is given', async () => {
    let now = { ...eve }
    fakeApi({
      'GET /me': () => [200, now],
      'GET /runners': [200, []],
      'POST /auth/access/request': (body) => {
        expect(body).toEqual({ message: 'Flood study', emailMe: false })
        now = { ...eve, status: 'pending' }
        return [200, { status: 'pending' }]
      },
    })
    open('/account')
    await userEvent.type(await screen.findByLabelText(/What do you want to use/), 'Flood study')
    expect(screen.queryByRole('heading', { name: 'Linked computers' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'People' })).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Ask for access' }))
    expect(await screen.findByText(/You asked for access/)).toBeInTheDocument()
    now = { ...eve, status: 'approved', roles: ['modeler'] }
    await userEvent.click(screen.getByRole('button', { name: 'Check again' }))
    expect(await screen.findByRole('heading', { name: 'Linked computers' })).toBeInTheDocument()
  })

  it('tells how many characters are left, and stops at the limit', async () => {
    fakeApi({ 'GET /me': [200, eve] })
    open('/account')
    const field = await screen.findByLabelText(/What do you want to use/)
    expect(field).toHaveAccessibleDescription('1000 of 1000 characters left')
    await userEvent.type(field, 'Flood study')
    expect(field).toHaveAccessibleDescription('989 of 1000 characters left')
    await userEvent.clear(field)
    await userEvent.click(field)
    await userEvent.paste('x'.repeat(1200))
    expect(field).toHaveValue('x'.repeat(1000))
    expect(field).toHaveAccessibleDescription('0 of 1000 characters left')
    expect(screen.getByText(/longest message/)).toBeInTheDocument()
  })

  it.each([
    ['says so when the answer comes by e-mail', { emailMe: true }, /You get an e-mail when/],
    ['says so when the API did not save that wish', {}, /will not get an e-mail/],
  ])('%s', async (_, saved, text) => {
    let now = { ...eve }
    fakeApi({
      'GET /me': () => [200, now],
      'POST /auth/access/request': (body) => {
        expect(body).toEqual({ message: '', emailMe: true })
        now = { ...eve, status: 'pending' }
        return [200, { status: 'pending', ...saved }]
      },
    })
    open('/account')
    await userEvent.click(await screen.findByRole('checkbox', { name: /E-mail me when/ }))
    const announced = screen.getAllByRole('status')
    await userEvent.click(screen.getByRole('button', { name: 'Ask for access' }))
    // In an element that was already on the page, or a screen reader stays silent.
    expect(announced).toContain((await screen.findByText(text)).parentElement)
  })

  it.each([
    ['rejected', /did not approve/],
    ['suspended', /is suspended/],
    ['revoked', /was taken away/],
  ])('says so on a page for modelers when the access is %s', async (status, text) => {
    const calls = fakeApi({ 'GET /me': [200, { ...eve, status }] })
    open('/runs')
    expect(await screen.findByText(text)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ask for access' })).not.toBeInTheDocument()
    expect(calls).toEqual(['GET /me'])
  })

  it('takes a computer that is not connected yet to its setup', async () => {
    fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, [laptop]] })
    open('/account')
    expect(await screen.findByRole('link', { name: 'Finish the setup' })).toHaveAttribute(
      'href',
      '/account/computer?computer=c1',
    )
    expect(screen.getByRole('link', { name: 'Set up a computer' })).toHaveAttribute(
      'href',
      '/account/computer',
    )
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
  const zoe = { ...eve, id: 'z', email: 'zoe@example.com', status: 'pending', message: 'My thesis' }

  it('shows requests first, and lets an admin approve one', async () => {
    let people = [eve, root, zoe]
    fakeApi({
      'GET /me': [200, root],
      'GET /users': () => [200, people],
      'POST /auth/access/admin/status': (body) => {
        expect(body).toEqual({ userId: 'z', to: 'approved', expected: 'pending' })
        people = [eve, root, { ...zoe, status: 'approved', roles: ['modeler'] }]
        return [200, { status: 'approved' }]
      },
    })
    open('/people')
    await screen.findByText('“My thesis”')
    const rows = within(screen.getByRole('main')).getAllByRole('listitem')
    expect(rows.map((row) => row.querySelector('strong')?.textContent)).toEqual([
      zoe.email,
      eve.email,
      root.email,
    ])
    // Nobody changes their own access.
    expect(within(rows[2]!).queryByRole('button')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: `Approve ${zoe.email}` }))
    expect(
      await screen.findByRole('button', { name: `Take access away from ${zoe.email}` }),
    ).toBeInTheDocument()
  })

  it('asks before it suspends, and shows what another admin did in the meantime', async () => {
    let people = [zoe, root]
    const calls = fakeApi({
      'GET /me': [200, root],
      'GET /users': () => [200, people],
      'POST /auth/access/admin/status': () => {
        people = [{ ...zoe, status: 'rejected' }, root]
        return [409, { error: 'status_changed', status: 'rejected' }]
      },
    })
    open('/people')
    await userEvent.click(await screen.findByRole('button', { name: `Suspend ${zoe.email}` }))
    expect(calls).not.toContain('POST /auth/access/admin/status')
    await userEvent.click(screen.getByRole('button', { name: 'Yes, suspend' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Another admin already changed')
    expect(screen.getByText('Request not approved')).toBeInTheDocument()
  })

  it('keeps the reason of a refusal when the list cannot be loaded again', async () => {
    let refused = false
    const calls = fakeApi({
      'GET /me': [200, root],
      'GET /users': () => (refused ? [503, {}] : [200, [zoe, root]]),
      'POST /auth/access/admin/status': () => {
        refused = true
        return [403, { error: 'access_denied', reason: 'permission_missing' }]
      },
    })
    open('/people')
    await userEvent.click(await screen.findByRole('button', { name: `Reject ${zoe.email}` }))
    expect(await screen.findByRole('alert')).toHaveTextContent('You are not allowed to do this.')
    // The session is read again, because the role may be gone.
    await waitFor(() => expect(calls.filter((call) => call === 'GET /me')).toHaveLength(2))
  })

  it('lets an admin put the WetSpa program there and take it away', async () => {
    const program = {
      platform: 'linux-x86_64',
      version: '2.0.0',
      size: 6_900_000,
      uploaded_at: '2026-12-30T10:00:00Z',
      licence: 'Do not share.',
      licence_sha256: 'l1',
      accepted_at: null,
    }
    let programs: unknown[] = []
    let refuse = true
    fakeApi({
      'GET /me': [200, root],
      'GET /users': [200, [root]],
      'GET /programs': () => [200, programs],
      'PUT /programs': () => {
        if (refuse) return [422, { detail: 'The file holds source code (a.f90).' }]
        programs = [program]
        return [200, programs]
      },
      'DELETE /programs/linux-x86_64': () => {
        programs = []
        return [204]
      },
    })
    open('/people')
    expect(await screen.findByText(/There is no program yet/)).toBeInTheDocument()
    const file = new File(['x'], 'wetspa-2.0.0-linux-x86_64.tar.gz', { type: 'application/gzip' })
    await userEvent.upload(screen.getByLabelText(/Put a new file here/), file)
    expect(await screen.findByRole('alert')).toHaveTextContent('holds source code')
    refuse = false
    await userEvent.upload(screen.getByLabelText(/Put a new file here/), file)
    expect(await screen.findByText('WetSpa 2.0.0 for Linux')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Remove WetSpa for Linux' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, remove' }))
    expect(await screen.findByText(/There is no program yet/)).toBeInTheDocument()
  })

  it('is closed to everyone else', async () => {
    const calls = fakeApi({ 'GET /me': [200, ada] })
    open('/people')
    expect(await screen.findByText('Only an admin can see this page.')).toBeInTheDocument()
    expect(calls).not.toContain('GET /users')
  })
})
