import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, open } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'], status: 'approved' }
const laptop = {
  id: 'c1',
  name: 'Laptop',
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: null as string | null,
}
const settings = (path: string) => ({
  path,
  title: null,
  kind: 'basin',
  basin: null,
  second_tables: [],
  problem: null,
})
const online = (paths = ['illinois-river/wetspa.json']) => ({
  ...laptop,
  last_seen_at: new Date().toISOString(),
  basins: { settings: paths.map(settings), truncated: false },
})

afterEach(() => vi.unstubAllGlobals())

describe('set up a computer', () => {
  it('goes from the installation to the token, the connection and a first run', async () => {
    const user = userEvent.setup()
    let computers: unknown[] = []
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': () => [200, computers],
      'POST /runners': (body) => {
        expect(body).toEqual({ name: 'Laptop' })
        computers = [laptop]
        return [201, { ...laptop, token: 'rffm_secret' }]
      },
      'POST /jobs': (body) => {
        expect(body).toEqual({ type: 'run_package', config_path: 'illinois-river/wetspa.json' })
        return [201, { id: 'j1' }]
      },
    })
    const router = open('/account/computer')
    await screen.findByLabelText('Name of the computer')
    const titles = screen.getAllByRole('heading', { level: 2 }).map((title) => title.textContent)
    expect(titles).toEqual([
      'Install the model and the runner',
      'Link this computer with a token',
      'Start the runner',
      'Run a model',
    ])
    expect(screen.getByRole('button', { name: 'Run the example basin' })).toBeDisabled()

    await user.type(screen.getByLabelText('Name of the computer'), 'Laptop')
    await user.click(screen.getByRole('button', { name: 'Link this computer' }))
    expect(await screen.findByText('rffm_secret')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Copy the token' }))
    expect(await navigator.clipboard.readText()).toBe('rffm_secret')
    expect(screen.getByText('Waiting for Laptop.')).toBeInTheDocument()
    expect(router.state.location.search).toBe('?computer=c1')

    computers = [online()]
    expect(
      await screen.findByText('Laptop is connected.', undefined, { timeout: 5000 }),
    ).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Run the example basin' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/runs/j1'))
  }, 10_000)

  it('gives a new token when the first one was not saved', async () => {
    const calls = fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, [laptop]],
      'DELETE /runners/c1': [204],
      'POST /runners': [201, { ...laptop, id: 'c2', token: 'rffm_second' }],
    })
    const router = open('/account/computer?computer=c1')
    await userEvent.click(await screen.findByRole('button', { name: 'Get a new token' }))
    const note = await screen.findByRole('group', { name: 'Token for Laptop' })
    expect(within(note).getByText('rffm_second')).toBeInTheDocument()
    expect(calls).toContain('DELETE /runners/c1')
    expect(router.state.location.search).toBe('?computer=c2')
  })

  it('says so when the computer has no example basin', async () => {
    fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, [online(['mine/wetspa.json'])]] })
    open('/account/computer?computer=c1')
    expect(await screen.findByText(/not in the list of Laptop yet/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Run the example basin' })).toBeDisabled()
    expect(screen.queryByRole('button', { name: 'Get a new token' })).not.toBeInTheDocument()
  })
})
