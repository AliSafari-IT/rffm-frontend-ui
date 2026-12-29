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
const FLOOD = {
  path: 'mill/flood',
  title: 'Mill creek to the town',
  crs: 'EPSG:32631',
  start: '2021-07-14T00:00:00',
  end: '2021-07-16T00:00:00',
  gauges: ['upstream'],
  problem: null,
}
const INFLOW = {
  path: 'mill/runs/2026-12-29-a/inflow.json',
  title: 'Mill creek',
  crs: 'EPSG:32631',
  start: '2020-01-01T00:00:00',
  end: '2022-01-01T00:00:00',
  gauges: ['upstream'],
}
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

describe('a flood model', () => {
  const withFloods = (inflows: unknown[], floods: unknown[] = [FLOOD]) => {
    const laptop = computer('Laptop', [...NEW, 'model_sfincs'])
    return [{ ...laptop, basins: { ...laptop.basins, flood_models: floods, inflows } }]
  }
  const pick = async () => userEvent.click(await screen.findByRole('radio', { name: /SFINCS/ }))

  it('starts with the flow that fits, for the chosen days', async () => {
    const others = [
      { ...INFLOW, path: 'other/inflow.json', gauges: ['mill'] },
      { ...INFLOW, path: 'far/inflow.json', crs: 'EPSG:31370' },
    ]
    const { router, sent } = start(withFloods([...others, INFLOW]))
    await pick()
    expect(screen.queryByText('Which settings file?')).not.toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /mill\/runs/ })).toBeChecked()
    expect(screen.queryByText('other/inflow.json')).not.toBeInTheDocument()
    expect(screen.queryByText('far/inflow.json')).not.toBeInTheDocument()
    const end = screen.getByLabelText('End of the flood')
    await userEvent.clear(end)
    await userEvent.type(end, '2021-07-17T12:00')
    await userEvent.click(screen.getByRole('button', { name: 'Make the flood map' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/runs/run-1'))
    expect(sent).toEqual([
      {
        type: 'run_model',
        config: {
          format: 'rffm-run',
          schema: 1,
          solver: 'sfincs',
          title: 'Mill creek to the town',
          domain: { path: 'mill/flood' },
          boundaries: [{ type: 'inflow_file', path: INFLOW.path }],
          time: { start: '2021-07-14T00:00', end: '2021-07-17T12:00' },
        },
      },
    ])
  })

  it('asks WetSpa for its flow first', async () => {
    const { sent } = start(withFloods([]))
    await pick()
    expect(screen.getByText(/no river flow for this flood model yet/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: /WetSpa/ }))
    await userEvent.selectOptions(
      screen.getByLabelText('Also save the river flow for a flood model'),
      'Mill creek to the town (flow at upstream)',
    )
    await choose()
    await waitFor(() =>
      expect(sent).toMatchObject([
        {
          config: {
            solver: 'wetspa',
            domain: { path: PATH, crs: 'EPSG:32631' },
            options: { inflow_gauges: ['upstream'] },
          },
        },
      ]),
    )
  })

  it('says why a flood model cannot be used, and what to do without one', async () => {
    start(withFloods([], [{ ...FLOOD, problem: 'tstart is missing.' }]))
    await pick()
    expect(screen.getByRole('radio', { name: /tstart is missing/ })).toBeDisabled()
  })

  it('tells what to do without a flood model', async () => {
    start(withFloods([], []))
    await pick()
    expect(screen.getByText('No flood model was found on your computer.')).toBeInTheDocument()
  })

  it('links a finished run to its map', async () => {
    const run = { ...RUN, solver: 'sfincs', config_path: 'mill/flood' }
    fakeApi({
      'GET /me': [200, { id: 'a', email: 'ada@example.com', roles: ['modeler'] }],
      'GET /jobs/run-1': [200, run],
    })
    open('/runs/run-1')
    const link = await screen.findByRole('link', { name: 'Open the flood map' })
    expect(link).toHaveAttribute('href', '/map?run=run-1')
    expect(screen.getByText('SFINCS')).toBeInTheDocument()
  })
})
