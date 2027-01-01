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

const program = {
  platform: 'linux-x86_64',
  version: '2.0.0',
  size: 6_900_000,
  uploaded_at: '2026-12-30T10:00:00Z',
  licence: 'Do not share the Fortran code.',
  licence_sha256: 'l1',
  accepted_at: null as string | null,
}

afterEach(() => vi.unstubAllGlobals())

describe('set up a computer', () => {
  it('goes from the token to the installation, the connection and a first run', async () => {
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
      'Link this computer with a token',
      'Get WetSpa and the runner',
      'Start the runner',
      'Run a model',
      'Update later',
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

  it('gives the model only after its licence is accepted, also when that text changes', async () => {
    const user = userEvent.setup()
    let now = { ...program }
    const accepted: unknown[] = []
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, [laptop]],
      'GET /programs': () => [200, [now, { ...now, platform: 'windows-x86_64' }]],
      'POST /programs/licence': (body) => {
        accepted.push(body)
        if (accepted.length === 1) {
          now = { ...now, licence: 'Do not share anything.', licence_sha256: 'l2' }
          return [409, { detail: 'The licence changed.' }]
        }
        now = { ...now, accepted_at: '2026-12-30T11:00:00Z' }
        return [204]
      },
    })
    open('/account/computer?computer=c1')
    expect(await screen.findByText('Do not share the Fortran code.')).toBeInTheDocument()
    expect(screen.queryByText('Model and runner')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continue' })).toBeDisabled()
    await user.click(screen.getByRole('checkbox', { name: /accept it/ }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Do not share anything.')).toBeInTheDocument()
    expect(screen.getByRole('alert')).toHaveTextContent('The licence changed.')
    expect(screen.getByRole('checkbox', { name: /accept it/ })).not.toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: /accept it/ }))
    await user.click(screen.getByRole('button', { name: 'Continue' }))

    expect(await screen.findByText('Model and runner')).toBeInTheDocument()
    expect(accepted).toEqual([{ sha256: 'l1' }, { sha256: 'l2' }])
    expect(screen.getByRole('link', { name: 'download the file' })).toHaveAttribute(
      'href',
      '/api/programs/linux-x86_64',
    )
    expect(screen.getByRole('link', { name: 'a file for Windows' })).toHaveAttribute(
      'href',
      '/api/programs/windows-x86_64',
    )
  })

  it('tells how to update, and from which day the model on the website is', async () => {
    fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, []], 'GET /programs': [200, [program]] })
    open('/account/computer#update')
    const part = within(await screen.findByRole('region', { name: 'Update later' }))
    expect(await part.findByText(/is from 30 Dec 2026/)).toBeInTheDocument()
    expect(part.getByText(/systemctl --user restart rffm-runner/)).toBeInTheDocument()
  })

  it('says so when the model is not on the website yet', async () => {
    fakeApi({ 'GET /me': [200, ada], 'GET /runners': [200, []] })
    open('/account/computer')
    expect(await screen.findByText(/not on this website yet/)).toBeInTheDocument()
  })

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
