import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Computer, ModelRunDetail, SettingsFile } from '../data/api'
import { byBasin, nameOf } from '../data/basinList'
import { fakeApi, open, type Answer } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'] }
const CHECKS = 'GET /jobs?type=inspection&mine=true&limit=100'
const PAGE = '/runs/new-calibration'

const file = (path: string, change: Partial<SettingsFile> = {}): SettingsFile => ({
  path,
  title: null,
  kind: 'basin',
  basin: null,
  second_tables: [],
  problem: null,
  ...change,
})
const VALLEY = file('valley/wetspa.json', { title: 'Upper valley' })
const MILL = file('mill/config.json', { title: 'Mill creek', second_tables: ['_2'] })
const BROKEN = file('old/config.json', { problem: '"pet_file" is missing.' })
const WET = file('mill/wet.json', { title: 'Mill creek', kind: 'scenario', basin: MILL.path })
const CALIBRATED = file('mill/calibrations/2026-12-23-1a2b/calibrated.json', {
  title: 'Mill creek',
  kind: 'calibrated',
  basin: MILL.path,
})
const ALL = [MILL, BROKEN, VALLEY, WET, CALIBRATED]

const computer = (settings: SettingsFile[] | null, change: Partial<Computer> = {}): Computer => ({
  id: 'c1',
  name: 'Laptop',
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: new Date().toISOString(),
  basins: settings && { settings, truncated: false },
  basins_at: settings && new Date(Date.now() - 20_000).toISOString(),
  ...change,
})

const job = (change: Partial<ModelRunDetail>): ModelRunDetail => ({
  id: 'job-1',
  type: 'inspection',
  owner_id: ada.id,
  config_path: MILL.path,
  status: 'queued',
  attempts: 0,
  runner: null,
  error: null,
  created_at: '2026-12-22T10:00:00Z',
  started_at: null,
  finished_at: null,
  needs_newer_runner: false,
  log: [],
  options: { validation_suffix: null },
  progress: null,
  ...change,
})

const RESULT = {
  format: 'rffm-inspection',
  schema: 1,
  created: '2026-12-22T10:00:02Z',
  basin: {
    name: 'Mill',
    start: '2001-12-01T00:00',
    end: '2002-03-31T00:00',
    steps: 121,
    dt_hours: 24,
    stations: { precipitation: 7, evaporation: 1, temperature: 0 },
    gridded: [],
    measured_flow: true,
    gauges: [],
    temperature: false,
    snow: false,
    grid: { rows: 2, columns: 2, cell_size_m: 100, cells: 4, subbasins: 3, area_km2: 1250 },
  },
  model: 'semi',
  parameters: [],
  findings: [],
  fingerprint: 'f1',
  monthly: null,
}

function api(computers: Computer[], more: Parameters<typeof fakeApi>[0] = {}) {
  return fakeApi({
    'GET /me': [200, ada] as Answer,
    'GET /runners': [200, computers] as Answer,
    [CHECKS]: [200, []] as Answer,
    'GET /jobs?limit=50&offset=0&map_steps=false': [200, []] as Answer,
    ...more,
  })
}

const summary = () => screen.getByRole('complementary', { name: 'Your calibration' })
const missing = () => screen.getByText('My basin is not in the list').closest('details')

beforeEach(() => {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  })
})
afterEach(() => vi.unstubAllGlobals())

describe('names and order', () => {
  it('puts what belongs to a basin after it, the newest calibration first', () => {
    const older = { ...CALIBRATED, path: 'mill/calibrations/2026-11-02-9f/calibrated.json' }
    const alone = file('other/x.json', { kind: 'scenario', title: 'Dry', basin: 'gone.json' })
    const sorted = byBasin([MILL, VALLEY, older, alone, CALIBRATED, WET])
    expect(sorted).toEqual([MILL, WET, CALIBRATED, older, VALLEY, alone])
    expect(sorted.map((f) => nameOf(f, sorted))).toEqual([
      'Mill creek',
      'Mill creek, scenario wet',
      'Mill creek, calibrated 23 Dec 2026',
      'Mill creek, calibrated 2 Nov 2026',
      'Upper valley',
      'Dry',
    ])
    expect(nameOf(BROKEN, [])).toBe('old')
  })
})

describe('the basin of a calibration', () => {
  it('is chosen with a click, and its data are checked with the tables that were chosen', async () => {
    let checks: ModelRunDetail[] = []
    const post = vi.fn((body: unknown): Answer => {
      checks = [job({ options: (body as ModelRunDetail).options })]
      return [201, checks[0]]
    })
    api([computer(ALL)], { [CHECKS]: () => [200, checks], 'POST /jobs': post })
    open(PAGE)
    const mill = await screen.findByRole('radio', { name: /Mill creek.*mill\/config.json.*_2/ })
    expect(screen.getByText(/on Laptop, 2\d s ago/)).toBeInTheDocument()
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked()
    expect(screen.getByRole('radio', { name: /old.*"pet_file" is missing/ })).toBeDisabled()
    expect(screen.queryByRole('radio', { name: /scenario|calibrated/ })).not.toBeInTheDocument()
    expect(missing()).not.toHaveAttribute('open')

    await userEvent.click(mill)
    expect(within(summary()).getByText('mill')).toBeInTheDocument()
    expect(within(summary()).getByText('Check the input data')).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Only the first set/ })).toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: /Both sets.*P_2.txt/ }))
    await userEvent.click(screen.getByRole('button', { name: 'Check the input data' }))
    expect(await screen.findByRole('radio', { name: /Mill creek.*being checked/ })).toBeChecked()
    expect(post.mock.lastCall?.[0]).toEqual({
      type: 'inspection',
      config_path: MILL.path,
      options: { validation_suffix: '_2' },
    })
  })

  it('asks for no tables when there is one set, and can be checked in the next step', async () => {
    let checks: ModelRunDetail[] = []
    api([computer(ALL)], {
      [CHECKS]: () => [200, checks],
      'POST /jobs': (body) => {
        expect(body).toMatchObject({ options: { validation_suffix: null } })
        checks = [job({ config_path: VALLEY.path })]
        return [201, checks[0]]
      },
    })
    open(PAGE)
    await userEvent.click(await screen.findByRole('radio', { name: /Upper valley/ }))
    expect(screen.queryByText(/Which tables/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next: Input data' }))
    expect(screen.getByText(/They were not checked yet/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Check the input data' }))
    expect(await screen.findByText(/The check waits/)).toBeInTheDocument()
  })

  it('keeps the facts of a checked basin, and checks again only for other tables', async () => {
    const done = job({ status: 'succeeded' })
    const typed = job({ id: 'job-2', config_path: 'far/away.json', status: 'failed' })
    api([computer(ALL)], {
      [CHECKS]: [200, [done, typed]],
      'GET /jobs/job-1': [200, done],
      'GET /jobs/job-1/results': [200, RESULT],
    })
    open(PAGE)
    const mill = await screen.findByRole('radio', { name: /Mill creek.*7 rain.*data checked/ })
    expect(screen.getByText(/Checked before, and not in the list/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /far.*did not work/ })).toBeEnabled()
    await userEvent.click(mill)
    const button = { name: 'Check the input data' }
    expect(screen.queryByRole('button', button)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: /Both sets/ }))
    expect(screen.getByRole('button', button)).toBeInTheDocument()
    expect(screen.getByText(/last check used other tables/)).toBeInTheDocument()
  })

  it('comes from a link, also when it was not checked before', async () => {
    api([computer(ALL)])
    open(`${PAGE}?settings=${encodeURIComponent(CALIBRATED.path)}`)
    const radio = await screen.findByRole('radio', { name: /Mill creek, calibrated 23 Dec 2026/ })
    await waitFor(() => expect(radio).toBeChecked())
  })

  it('can still be typed when a link names a file that is not in the list', async () => {
    api([computer(ALL)])
    open(`${PAGE}?settings=new/config.json`)
    expect(await screen.findByLabelText(/Its settings file/)).toHaveValue('new/config.json')
    expect(screen.getByText('new/config.json was not found on Laptop.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Add anyway' })).toBeInTheDocument()
    expect(missing()).toHaveAttribute('open')
  })
})

describe('without a list', () => {
  it('says where a basin must be when there is none', async () => {
    api([computer([])])
    open(PAGE)
    expect(await screen.findByText('No basin was found on Laptop.')).toBeInTheDocument()
    expect(screen.getAllByText('~/.config/rffm/runner.toml')[0]).toBeVisible()
  })

  it.each([PAGE, '/runs'])('explains how to get one, and lets you type on %s', async (page) => {
    api([computer(null)])
    open(page)
    expect(await screen.findByText('share_basin_list')).toBeInTheDocument()
    expect(screen.getByLabelText(/settings file/i)).toBeVisible()
    expect(screen.queryByText('My basin is not in the list')).not.toBeInTheDocument()
  })
})

describe('computers', () => {
  it('shows the last list of a computer that is off', async () => {
    const at = '2026-12-01T10:00:00Z'
    api([computer(ALL, { last_seen_at: at, basins_at: at })])
    open(PAGE)
    expect(await screen.findByText('Your computer is not connected.')).toBeInTheDocument()
    expect(screen.getByText(/Found in.*2026/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Upper valley/ })).toBeEnabled()
  })

  it('names the computer of each basin, and shows the same path once', async () => {
    const office = { id: 'c2', name: 'Office PC', last_seen_at: '2026-12-01T10:00:00Z' }
    api([computer([VALLEY, MILL], office), computer([MILL])])
    open(PAGE)
    expect(await screen.findAllByRole('radio', { name: /Mill creek/ })).toHaveLength(1)
    expect(screen.getByText(/folder on Office PC/)).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /Upper valley/ })).toBeInTheDocument()
  })
})

describe('a model run', () => {
  const post = {
    'POST /jobs': (body: unknown): Answer => {
      expect(body).toEqual({ type: 'run_package', config_path: CALIBRATED.path })
      return [201, job({ type: 'run_package', options: null })]
    },
    'GET /jobs/job-1': [200, job({ type: 'run_package', options: null })] as Answer,
  }

  it('starts from the list, which also has scenarios and calibrations', async () => {
    const calls = api([computer(ALL)], post)
    const router = open('/runs')
    const radio = await screen.findByRole('radio', { name: /Mill creek, calibrated 23 Dec 2026/ })
    expect(screen.getByRole('radio', { name: /Mill creek, scenario wet/ })).toBeEnabled()
    expect(screen.getByRole('radio', { name: /Cannot be used/ })).toBeDisabled()
    for (const each of screen.getAllByRole('radio')) expect(each).not.toBeChecked()
    await userEvent.click(screen.getByRole('button', { name: 'Start the run' }))
    expect(calls).not.toContain('POST /jobs')

    await userEvent.click(radio)
    expect(screen.getByRole('link', { name: 'Set up a calibration' })).toHaveAttribute(
      'href',
      `${PAGE}?settings=${encodeURIComponent(CALIBRATED.path)}`,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Start the run' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/runs/job-1'))
  })

  it('has the file from a finished calibration chosen', async () => {
    api([computer(ALL)])
    open(`/runs?settings=${encodeURIComponent(CALIBRATED.path)}`)
    expect(await screen.findByRole('radio', { name: /calibrated 23 Dec/ })).toBeChecked()
  })

  it('takes a typed path that is not in the list', async () => {
    api([computer([VALLEY])], post)
    const router = open(`/runs?settings=${encodeURIComponent(CALIBRATED.path)}`)
    const button = await screen.findByRole('button', { name: 'Start anyway' })
    expect(missing()).toHaveAttribute('open')
    await userEvent.click(button)
    await waitFor(() => expect(router.state.location.pathname).toBe('/runs/job-1'))
  })

  it('says before the start that a typed file is not there', async () => {
    const old = computer(null, { id: 'c2', name: 'Old PC' })
    const calls = api([computer(ALL), old])
    open('/runs')
    await userEvent.click(await screen.findByText('My basin is not in the list'))
    const input = screen.getByLabelText(/Settings file of the model/)
    const start = { name: 'Start the run with this file' }

    // A folder is no settings file, and nobody is warned halfway a word.
    await userEvent.type(input, 'wetspa')
    expect(screen.queryByText(/was not found on/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', start))
    expect(calls).not.toContain('POST /jobs')

    await userEvent.type(input, '/config.json')
    expect(screen.getByText('wetspa/config.json was not found on Laptop.')).toBeInTheDocument()
    expect(screen.getByText(/Old PC gives no list/)).toBeInTheDocument()
    expect(screen.queryByRole('button', start)).not.toBeInTheDocument()

    await userEvent.clear(input)
    await userEvent.type(input, BROKEN.path)
    expect(screen.getByText('old/config.json cannot be used.')).toBeInTheDocument()

    await userEvent.clear(input)
    await userEvent.type(input, ` ${VALLEY.path} `)
    expect(screen.queryByText(/not found on|cannot be used\./)).not.toBeInTheDocument()
    expect(screen.getByRole('button', start)).toBeInTheDocument()
  })
})
