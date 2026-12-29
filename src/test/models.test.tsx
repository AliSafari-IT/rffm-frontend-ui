import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fakeApi, open, type Answer } from './fakeApi'

const WETSPA = {
  id: 'wetspa',
  name: 'WetSpa',
  type: 'hydrological',
  version: '2.0.0',
  description: 'Turns rainfall into river flow.',
}
const SFINCS = { ...WETSPA, id: 'sfincs', name: 'SFINCS', type: 'hydraulic' }
const PATH = 'mill/wetspa.json'
const FILE = { path: PATH, title: 'Mill creek', kind: 'basin', basin: null, second_tables: [] }
const computer = (name: string, features: string[], listed = true) => ({
  id: name,
  name,
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: new Date().toISOString(),
  features,
  basins: { settings: listed ? [{ ...FILE, problem: null }] : [], truncated: false },
})
const NEW = ['inspection', 'model_wetspa']
const OLD = ['inspection']
const RUN = {
  id: 'run-1',
  type: 'run_model',
  solver: 'wetspa',
  owner_id: 'a',
  config_path: PATH,
  status: 'succeeded',
  attempts: 1,
  runner: 'Laptop',
  error: null,
  created_at: '2026-12-29T10:00:00Z',
  started_at: '2026-12-29T10:00:01Z',
  finished_at: '2026-12-29T10:01:00Z',
  log: [],
  options: null,
  progress: null,
}

function start(computers: unknown[], models: Answer = [200, [WETSPA, SFINCS]]) {
  const sent: unknown[] = []
  fakeApi({
    'GET /me': [200, { id: 'a', email: 'ada@example.com', roles: ['modeler'] }],
    'GET /runners': [200, computers],
    'GET /models': models,
    'GET /jobs?limit=50&offset=0&map_steps=false': [200, [RUN]],
    'POST /jobs': (body) => {
      sent.push(body)
      return [201, RUN]
    },
    'GET /jobs/run-1': [200, RUN],
  })
  return { router: open('/runs'), sent }
}

async function choose() {
  await userEvent.click(await screen.findByRole('radio', { name: /Mill creek/ }))
  await userEvent.click(screen.getByRole('button', { name: 'Start the run' }))
}

afterEach(() => vi.unstubAllGlobals())

describe('the model selector', () => {
  it('starts a run of the chosen model', async () => {
    const { router, sent } = start([computer('Laptop', NEW)])
    expect(await screen.findByRole('radio', { name: /WetSpa/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /SFINCS.*No linked computer/ })).toBeDisabled()
    await choose()
    await waitFor(() => expect(router.state.location.pathname).toBe('/runs/run-1'))
    expect(sent).toEqual([
      {
        type: 'run_model',
        config: {
          format: 'rffm-run',
          schema: 1,
          solver: 'wetspa',
          title: 'Mill creek',
          domain: { path: PATH },
        },
      },
    ])
    expect(await screen.findByRole('link', { name: 'Open the results' })).toBeInTheDocument()
    expect(screen.getByText('WetSpa')).toBeInTheDocument()
  })

  it('offers another model when a computer can run it', async () => {
    const { sent } = start([computer('Laptop', [...NEW, 'model_sfincs'])])
    await userEvent.click(await screen.findByRole('radio', { name: /SFINCS/ }))
    await choose()
    await waitFor(() => expect(sent).toMatchObject([{ config: { solver: 'sfincs' } }]))
  })

  it.each([
    ['the runner is older', [computer('Laptop', OLD)]],
    [
      'the computer with the file is older',
      [computer('Laptop', OLD), computer('Office', NEW, false)],
    ],
  ])('starts the older kind of run when %s', async (_, computers) => {
    const { sent } = start(computers)
    expect(await screen.findByRole('radio', { name: /WetSpa/ })).toBeEnabled()
    await choose()
    await waitFor(() => expect(sent).toEqual([{ type: 'run_package', config_path: PATH }]))
  })

  it('leaves the choice out when the server has no list', async () => {
    const { sent } = start([computer('Laptop', OLD)], [404, { detail: 'Not Found' }])
    await choose()
    expect(screen.queryByText('Which model?')).not.toBeInTheDocument()
    await waitFor(() => expect(sent).toEqual([{ type: 'run_package', config_path: PATH }]))
  })
})
