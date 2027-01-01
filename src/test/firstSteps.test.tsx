import { cleanup, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, open } from './fakeApi'

const eve = { id: 'e', email: 'eve@example.com', roles: [] as string[], status: 'none' }
const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'], status: 'approved' }
const laptop = { id: 'c1', name: 'Laptop', created_at: '2026-12-21T10:00:00Z', last_seen_at: null }
const seen = { ...laptop, id: 'c2', last_seen_at: '2026-12-22T10:00:00Z' }
const run = (owner_id: string) => ({ id: 'j1', type: 'run_package', status: 'succeeded', owner_id })
const runs = 'GET /jobs?limit=50&offset=0&map_steps=false'

const next = async () => {
  const section = await screen.findByRole('region', { name: /next steps|how to start/i })
  const current = within(section)
    .getAllByRole('listitem')
    .filter((item) => item.hasAttribute('aria-current'))
  expect(current).toHaveLength(1)
  return within(current[0]!)
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('first steps', () => {
  it('start with an account for a visitor', async () => {
    fakeApi({})
    open('/')
    const link = (await next()).getByRole('link', { name: 'Create an account' })
    expect(link).toHaveAttribute('href', '/register')
  })

  it('go on with access', async () => {
    fakeApi({ 'GET /me': [200, eve] })
    open('/')
    const link = (await next()).getByRole('link', { name: 'Ask for access' })
    expect(link).toHaveAttribute('href', '/account')
  })

  it.each([
    ['without a computer', [], '/account/computer#wetspa'],
    ['with a half installed one', [laptop], '/account/computer?computer=c1#wetspa'],
  ])('bring an approved person to WetSpa, %s', async (_, computers, href) => {
    fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, computers], [runs]: [200, []] })
    open('/account')
    expect((await next()).getByRole('link', { name: 'Get WetSpa' })).toHaveAttribute('href', href)
  })

  it.each([
    ['somebody else ran a model', run('b')],
    ['the input data was checked', { ...run('a'), type: 'inspection' }],
  ])('then ask for a first run, also when %s', async (_, job) => {
    const now = { ...seen, last_seen_at: new Date().toISOString() }
    fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, [laptop, now]], [runs]: [200, [job]] })
    open('/')
    await userEvent.click((await next()).getByRole('link', { name: 'Run the example' }))
    // The setup page knows the computer, or its button could not be pressed.
    expect(await screen.findByRole('button', { name: 'Run the example basin' })).toBeEnabled()
  })

  it('go away after the first run', async () => {
    const calls = fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, [seen]],
      [runs]: [200, [run('a')]],
    })
    open('/account')
    expect(await screen.findByText('Laptop')).toBeInTheDocument()
    await vi.waitFor(() => expect(calls).toContain(runs))
    expect(screen.queryByText('Your next steps')).not.toBeInTheDocument()
  })
})

describe('pages that need access', () => {
  it('tell a visitor what they are for', async () => {
    fakeApi({})
    open('/prepare')
    expect(await screen.findByText(/Turn your own maps and measurements/)).toBeInTheDocument()
    const main = within(screen.getByRole('main'))
    expect(main.getByRole('link', { name: 'Create an account' })).toBeInTheDocument()
  })

  it('open step 2 of the setup after signing in from the e-mail', async () => {
    fakeApi({})
    open('/account/computer#wetspa')
    const main = within(screen.getByRole('main'))
    const href = (await main.findByRole('link', { name: 'Sign in' })).getAttribute('href')!
    cleanup()
    fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, []] })
    const router = open(href)
    expect(await screen.findByText('Get WetSpa and the runner')).toBeInTheDocument()
    expect(router.state.location.hash).toBe('#wetspa')
  })
})
