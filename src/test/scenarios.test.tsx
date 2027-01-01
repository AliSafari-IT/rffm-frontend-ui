import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Computer, RunConfig } from '../data/api'
import { configOf, draftOf, newPlace, placeText, runnerProblem, withFlood } from '../data/scenarios'
import { fakeApi, open, type Answer } from './fakeApi'

const WHEN = '2026-12-31T00:00:00Z'
const UPLOAD = `rffm-uploads/${'a'.repeat(64)}.csv`
const FLOOD = {
  path: 'mill/flood',
  title: 'Mill creek to the town',
  crs: 'EPSG:32631',
  start: '2021-07-14T00:00:00',
  end: '2021-07-16T00:00:00',
  gauges: ['upstream'],
  problem: null,
}
const LAPTOP = {
  id: 'c1',
  name: 'Laptop',
  created_at: WHEN,
  last_seen_at: WHEN,
  features: ['model_wetspa', 'model_sfincs', 'uploads'],
  basins: { settings: [], truncated: false, flood_models: [FLOOD], inflows: [] },
  projects: null,
} as unknown as Computer
const MODELS = ['wetspa', 'sfincs'].map((id) => ({
  id,
  name: id === 'wetspa' ? 'WetSpa' : 'SFINCS',
  type: id === 'wetspa' ? 'hydrological' : 'hydraulic',
  version: '1',
  description: 'A model.',
}))
const PROJECT = {
  id: 'p1',
  owner_id: 'a',
  title: 'Mill creek floods',
  description: null,
  area: {},
  computer_id: null,
  folder: null,
  archived: false,
  created_at: WHEN,
  updated_at: WHEN,
}
const FILE = {
  id: 'f1',
  project_id: 'p1',
  name: 'october',
  kind: 'discharge',
  unit: 'm3/s',
  crs: null,
  vertical_datum: null,
  media_type: 'text/csv',
  size: 2100,
  sha256: 'a'.repeat(64),
  workspace_path: UPLOAD,
  rows: 6,
  first_time: '2021-07-14T00:00:00',
  last_time: '2021-07-16T00:00:00',
  step_seconds: null,
  created_at: WHEN,
}
const CONFIG: RunConfig = {
  format: 'rffm-run',
  schema: 1,
  solver: 'sfincs',
  title: 'Design flow',
  domain: { path: 'mill/flood' },
  boundaries: [{ type: 'discharge', name: 'upstream', at: 'upstream', path: UPLOAD }],
  time: { start: '2021-07-14T00:00', end: '2021-07-16T00:00' },
}
const revision = (n: number, config = CONFIG, note: string | null = null) => ({
  scenario_id: 's1',
  revision: n,
  based_on: n > 1 ? n - 1 : null,
  note,
  config,
  config_sha256: String(n),
  created_at: WHEN,
  created_by: 'a',
})
const SCENARIO = {
  id: 's1',
  project_id: 'p1',
  title: 'Design flow',
  solver: 'sfincs',
  latest_revision: 1,
  cloned_from: null,
  archived: false,
  created_at: WHEN,
  updated_at: WHEN,
}
const run = (id: string, status: string, n = 1) => ({
  scenario_id: 's1',
  revision: n,
  config_sha256: '1',
  job: { id, type: 'run_model', solver: 'sfincs', status, created_at: WHEN, runner: 'Laptop' },
})
const list = (...items: unknown[]): Answer => [200, { items, next: null }]

function start(path: string, answers: Parameters<typeof fakeApi>[0] = {}) {
  const calls = fakeApi({
    'GET /me': [200, { id: 'a', email: 'ada@example.com', roles: ['modeler'] }],
    'GET /runners': [200, [LAPTOP]],
    'GET /models': [200, MODELS],
    'GET /projects?limit=100&archived=false&mine=true': list(PROJECT),
    'GET /projects/p1': [200, PROJECT],
    'GET /projects/p1/scenarios?limit=100&archived=false': list(SCENARIO),
    'GET /projects/p1/studies?limit=100&archived=false': list(),
    'GET /projects/p1/boundary-files?limit=100': list(FILE),
    'POST /scenarios/validate': [200, { valid: true, problems: [], not_checked: ['files'] }],
    'GET /scenarios/s1': [200, { ...SCENARIO, latest: revision(1) }],
    'GET /scenarios/s1/runs?limit=50': list(),
    ...answers,
  })
  return { router: open(path), calls }
}

afterEach(() => vi.unstubAllGlobals())

describe('the form of a scenario', () => {
  it('gives back the config that it started from, with what it does not show', () => {
    const river: RunConfig = {
      format: 'rffm-run',
      schema: 1,
      solver: 'wetspa',
      title: 'Wet',
      domain: { path: 'mill/wetspa.json', crs: 'EPSG:32631' },
      inputs: { precip_file: 'mill/wet.txt', grid_dir: 'mill/maps' },
      outputs: [{ type: 'map', variable: 'runoff', statistic: 'sum' }],
      time: { start: '2020-01-01T00:00:30', end: '2021-01-01T00:00:00' },
      options: {
        model: 'semi',
        runoff_scheme: 'antecedent',
        inflow_gauges: ['upstream'],
        parameters: { ki: 2.5, k_ep: 1.1 },
      },
    }
    const flood: RunConfig = {
      ...CONFIG,
      boundaries: [
        { type: 'discharge', name: 'a', at: [1.5, 2], value: 0 },
        { type: 'water_level', name: 'sea', at: [3, 4], path: 'mill/tide.csv' },
      ],
      options: { advection: false, alpha: 0.4 },
    }
    const inflow: RunConfig = { ...CONFIG, boundaries: [{ type: 'inflow_file', path: 'x.json' }] }
    for (const config of [river, flood, inflow, CONFIG]) {
      const made = configOf(draftOf(config.solver, config), config)
      expect(made.problems).toEqual([])
      expect(made.config).toEqual(config)
    }
  })

  it('takes away what was emptied', () => {
    const base: RunConfig = {
      solver: 'wetspa',
      title: 'Wet',
      domain: { path: 'a.json' },
      inputs: { precip_file: 'wet.txt' },
      options: { routing: 'outlet', parameters: { ki: 1 } },
    }
    const draft = draftOf('wetspa', base)
    const tables = { ...draft.tables, precip_file: ' ' }
    const { config } = configOf({ ...draft, tables, routing: '', parameters: '' }, base)
    expect(config).not.toHaveProperty('inputs')
    expect(config).not.toHaveProperty('options')
  })

  it.each([
    ['ki', /“ki” is not a parameter/],
    ['ki 1,5', /is not a parameter/],
    ['ki 1\nki = 2', /ki is there twice/],
  ])('refuses the parameters %j', (parameters, problem) => {
    const draft = { ...draftOf('wetspa'), title: 'a', path: 'a.json', parameters }
    expect(configOf(draft).problems).toEqual([expect.stringMatching(problem)])
  })

  it('reads a place as x and y, or as a name', () => {
    const made = (at: string) => {
      const places = [newPlace('discharge', { name: 'a', at, value: '1' })]
      const draft = { ...draftOf('sfincs'), title: 'a', path: 'b', flow: 'places' as const, places }
      const { config, problems } = configOf(draft)
      const [first] = config.boundaries!
      return problems.length ? problems : first && 'at' in first && first.at
    }
    expect(made('362550, 3996510')).toEqual([362550, 3996510])
    expect(made('-1.5 2e3')).toEqual([-1.5, 2000])
    expect(made('up_stream')).toBe('up_stream')
    for (const wrong of ['', '12', '1, 2, 3', 'the bridge']) {
      expect(made(wrong)).toEqual(['The place of a must be x and y, or one name.'])
    }
  })

  it('fills in the gauges and the period of a flood model, and keeps what is there', () => {
    const filled = withFlood(draftOf('sfincs'), FLOOD.path, FLOOD)
    expect(filled).toMatchObject({ start: '2021-07-14T00:00', places: [{ at: 'upstream' }] })
    const given = { ...filled, start: '2021-07-15T00:00' }
    expect(withFlood(given, 'other', { ...FLOOD, gauges: ['b'] })).toMatchObject({
      start: '2021-07-15T00:00',
      places: [{ at: 'upstream' }],
    })
  })

  it('knows when the runner is too old', () => {
    const older = { ...LAPTOP, features: ['model_wetspa', 'model_sfincs'] }
    expect(runnerProblem(CONFIG, [LAPTOP])).toBeNull()
    expect(runnerProblem(CONFIG, [older])).toMatch(/runner 0\.5\.0 or newer/)
    const own: RunConfig = { ...CONFIG, boundaries: [{ type: 'inflow_file', path: 'x.json' }] }
    expect(runnerProblem(own, [older])).toBeNull()
    expect(runnerProblem(own, [{ ...older, features: [] }])).toMatch(/can run this model/)
    expect(runnerProblem(own, [])).toMatch(/No computer/)
  })

  it('names the place of a mistake', () => {
    expect(placeText(['body', 'file', 3, 'value'])).toBe('Line 3, value')
    expect(placeText(['body', 'config', 'boundaries', 0, 'name'])).toBe('boundaries, 1, name')
  })
})

describe('the pages of projects and scenarios', () => {
  it('makes a project', async () => {
    const sent: unknown[] = []
    const { router } = start('/scenarios', {
      'POST /projects': (body) => {
        sent.push(body)
        return [201, PROJECT]
      },
    })
    expect(await screen.findByRole('link', { name: 'Mill creek floods' })).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText('Name'), 'Mill creek floods')
    await userEvent.click(screen.getByRole('button', { name: 'Create the project' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/scenarios/projects/p1'))
    expect(sent).toEqual([{ title: 'Mill creek floods', description: null }])
  })

  it('shows a project with its files, and every mistake in an upload', async () => {
    const { calls } = start('/scenarios/projects/p1', {
      'POST /projects/p1/boundary-files': [
        422,
        {
          code: 'invalid_boundary_file',
          detail: 'Line 3: the value must be a number.',
          errors: [
            { type: 'value_error', loc: ['body', 'file', 3, 'value'], msg: 'Not a number' },
            { type: 'value_error', loc: ['body', 'file', 4, 'time'], msg: 'Not after' },
          ],
        },
      ],
      'DELETE /boundary-files/f1': [
        409,
        { code: 'file_in_use', detail: 'The scenario "Design flow" names this file.' },
      ],
    })
    expect(await screen.findByText(/6 values in m³\/s · 2 kB/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Download october' })).toHaveAttribute(
      'href',
      '/api/boundary-files/f1/content',
    )
    await userEvent.click(screen.getByText('Upload a file'))
    const input = screen.getByLabelText(/^File, at most/)
    await userEvent.upload(input, new File(['time,value\n'], 'My flow (1).csv'))
    expect(screen.getByLabelText(/^Name: letters/)).toHaveValue('My_flow_1')
    // Vitest cannot send the file of a form. What goes into the form is checked instead.
    const form = vi.spyOn(FormData.prototype, 'append').mockImplementation(() => {})
    // jsdom does not see the chosen file, and holds the required field back when this is clicked.
    fireEvent.submit(input.closest('form')!)
    const alert = await screen.findByRole('alert')
    expect(within(alert).getByText('Line 3, value: Not a number')).toBeInTheDocument()
    expect(within(alert).getByText('Line 4, time: Not after')).toBeInTheDocument()
    expect(calls).toContain('POST /projects/p1/boundary-files')
    expect(form.mock.calls).toEqual([
      ['about', JSON.stringify({ kind: 'discharge', name: 'My_flow_1', unit: 'm3/s' })],
      ['file', expect.any(File)],
    ])
    form.mockRestore()

    await userEvent.click(screen.getByRole('button', { name: 'Delete october' }))
    await userEvent.click(screen.getByRole('button', { name: 'Yes, delete' }))
    expect(await screen.findByText(/names this file/)).toBeInTheDocument()
  })

  it('saves a scenario with an uploaded file, after telling what is missing', async () => {
    const sent: unknown[] = []
    const { router } = start('/scenarios/projects/p1/new', {
      'POST /projects/p1/scenarios': (body) => {
        sent.push(body)
        return [201, { ...SCENARIO, latest: revision(1) }]
      },
    })
    await userEvent.click(await screen.findByRole('radio', { name: /SFINCS/ }))
    await userEvent.type(screen.getByLabelText('Name of the scenario'), 'Design flow')
    await userEvent.selectOptions(screen.getByLabelText('Flood model'), 'mill/flood')
    await userEvent.click(screen.getByRole('radio', { name: /Flow that I give/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Save the scenario' }))
    expect(screen.getByText('Give the value of upstream.')).toBeInTheDocument()
    expect(sent).toEqual([])
    await userEvent.selectOptions(screen.getByLabelText('Flow'), 'A table over time')
    await userEvent.selectOptions(screen.getByLabelText('Table'), 'october (uploaded)')
    await userEvent.click(screen.getByRole('button', { name: 'Save the scenario' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/scenarios/s1'))
    expect(sent).toEqual([{ title: 'Design flow', config: CONFIG }])
  })

  it('shows what the API finds wrong while someone types', async () => {
    start('/scenarios/s1', {
      'POST /scenarios/validate': [
        200,
        {
          valid: false,
          problems: [{ type: 'x', loc: ['body', 'config', 'domain', 'path'], msg: 'Wrong path' }],
          not_checked: [],
        },
      ],
    })
    expect(await screen.findByText('domain, path: Wrong path', {}, { timeout: 3000 })).toBeVisible()
  })

  it('starts one run, also when the answer was lost, and links to the results', async () => {
    const keys: (string | null)[] = []
    let runs = list()
    start('/scenarios/s1', { 'GET /scenarios/s1/runs?limit=50': () => runs })
    const button = await screen.findByRole('button', { name: 'Run revision 1' })
    const before = globalThis.fetch
    vi.stubGlobal('fetch', async (input: Request) => {
      if (input.method !== 'POST' || !input.url.endsWith('/runs')) return before(input)
      keys.push(input.headers.get('Idempotency-Key'))
      if (keys.length === 1) throw new TypeError('lost')
      runs = list(run('r1', 'succeeded'))
      return new Response(JSON.stringify(run('r1', 'queued')), { status: 201 })
    })
    await userEvent.click(button)
    expect(await screen.findByRole('alert')).toHaveTextContent('not available')
    await userEvent.click(button)
    expect(await screen.findByRole('link', { name: 'Open the results' })).toHaveAttribute(
      'href',
      '/map?run=r1',
    )
    expect(keys[0]).toMatch(/^[a-z0-9-]{8,100}$/)
    expect(keys[1]).toBe(keys[0])
  })

  it('saves a change as the next revision, and does not run what is not saved', async () => {
    const sent: unknown[] = []
    let latest = 1
    const next: RunConfig = { ...CONFIG, title: 'Design flow 2' }
    start('/scenarios/s1', {
      'GET /scenarios/s1': () => [
        200,
        {
          ...SCENARIO,
          latest_revision: latest,
          latest: latest === 1 ? revision(1) : revision(2, next, 'Longer name'),
        },
      ],
      'POST /scenarios/s1/revisions': (body) => {
        sent.push(body)
        latest = 2
        return [201, revision(2, next)]
      },
    })
    await userEvent.type(await screen.findByLabelText('Name on the results'), ' 2')
    expect(screen.getByRole('button', { name: 'Run revision 1' })).toBeDisabled()
    await userEvent.type(screen.getByLabelText(/What did you change/), 'Longer name')
    await userEvent.click(screen.getByRole('button', { name: 'Save as revision 2' }))
    expect(await screen.findByRole('button', { name: 'Run revision 2' })).toBeEnabled()
    expect(sent).toEqual([{ based_on: 1, note: 'Longer name', config: next }])
  })

  it('opens an older revision', async () => {
    start('/scenarios/s1?revision=1', {
      'GET /scenarios/s1': [200, { ...SCENARIO, latest_revision: 2, latest: revision(2) }],
      'GET /scenarios/s1/revisions/1': [200, revision(1)],
    })
    expect(await screen.findByText(/revision 1 of 2/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Run revision 1' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Open the latest' })).toBeInTheDocument()
  })

  it('only shows an archived scenario', async () => {
    start('/scenarios/s1', {
      'GET /scenarios/s1': [200, { ...SCENARIO, archived: true, latest: revision(1) }],
    })
    expect(await screen.findByText('This scenario is archived.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Run revision/ })).not.toBeInTheDocument()
    expect(screen.getByLabelText('Name on the results')).toBeDisabled()
  })
})
