import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Computer } from '../data/api'
import {
  folderName,
  numberText,
  percentText,
  readLandCover,
  shiftText,
  subbasinsOf,
  toggled,
  type Analysis,
  type Change,
  type Experiment,
  type LandCover,
  type PointComparison,
} from '../data/studies'
import { fakeApi, open, type Answer } from './fakeApi'

const WHEN = '2026-12-31T10:00:00Z'
const PATH = 'creek/maps.toml'
const JOBS = `GET /jobs?type=map_step&mine=true&limit=100&config_path=${encodeURIComponent(PATH)}`
const CALIBRATIONS = `GET /jobs?type=calibrate_basin&mine=true&limit=100&config_path=${encodeURIComponent('creek/run/wetspa.json')}`
const LAPTOP = {
  id: 'c1',
  name: 'Laptop',
  created_at: WHEN,
  last_seen_at: WHEN,
  features: ['map_steps', 'provenance'],
  basins: null,
  projects: {
    projects: [{ path: PATH, title: 'Mill creek', problem: null, done: 19, steps: 19 }],
    folders: [],
  },
} as unknown as Computer

const note = (id: string, kind: string, text: string, more = {}) => ({
  id,
  kind,
  text,
  experiment_id: null,
  created_at: WHEN,
  created_by: 'a',
  withdrawn_at: null,
  ...more,
})
const STUDY = {
  id: 's1',
  project_id: 'p1',
  title: 'Towns and floods',
  question: 'Do floods grow with towns?',
  archived: false,
  created_at: WHEN,
  updated_at: WHEN,
  notes: [note('n1', 'hypothesis', 'Peaks grow.')],
  experiments: [{ id: 'e1', title: 'Upper town', created_at: WHEN }],
}
const PROJECT = { id: 'p1', title: 'Mill creek floods', archived: false }

const COVER = {
  name: 'upper_town',
  identity: 'a'.repeat(64),
  generator: 'rffm-data-pipeline 0.1.0',
  recipe: {},
  selection: { subbasins: [3], cells: 20, area_km2: 2 },
  change: {
    cells: 5,
    area_km2: 0.5,
    percent_of_selection: 25,
    percent_of_catchment: 5,
    subbasins: [3],
  },
  transitions: [{ from: 10, to: 13, cells: 5, area_km2: 0.5 }],
  classes: [
    { number: 10, name: 'Grasslands', before_km2: 2, after_km2: 1.5 },
    { number: 13, name: 'Urban', before_km2: 0, after_km2: 0.5 },
  ],
  maps: [
    {
      name: 'runoff_co',
      title: 'Runoff coefficient',
      unit: '',
      cells: 5,
      outside: 0,
      mean_before: 0.3,
      mean_after: 0.45,
      sha256_before: 'a'.repeat(64),
      sha256_after: 'b'.repeat(64),
    },
  ],
  notes: [],
  limitations: ['Evapotranspiration stays.'],
} satisfies LandCover

const job = (id: string, more = {}) => ({
  id,
  type: 'run_model',
  owner_id: 'a',
  config_path: 'creek/run/wetspa.json',
  step: null,
  solver: 'wetspa',
  status: 'succeeded',
  attempts: 1,
  runner: 'Laptop',
  error: null,
  error_code: null,
  created_at: WHEN,
  started_at: WHEN,
  finished_at: WHEN,
  needs_newer_runner: false,
  ...more,
})
const experiment = (runs: (object | null)[], more = {}) =>
  ({
    id: 'e1',
    study_id: 's1',
    title: 'Upper town',
    config_path: 'creek/run/wetspa.json',
    points: [{ name: 'bridge', subbasin: 3 }],
    evidence: null,
    members: runs.map((run, position) => ({
      position,
      role: position ? 'alternative' : 'baseline',
      title: position ? 'Town' : 'Now',
      scenario_id: `sc${position}`,
      revision: 1,
      land_cover: position ? COVER : null,
      run,
      attempts: run ? 1 : 0,
    })),
    analyses: [],
    created_at: WHEN,
    created_by: 'a',
    ...more,
  }) as unknown as Experiment

const pair = (before: number, after: number): Change[] =>
  [before, after].map((value) => ({
    value,
    difference: value - before,
    percent: before ? (100 * (value - before)) / before : null,
  }))
const point = (name: string, subbasin: number | null, peak: number): PointComparison => ({
  name,
  subbasin,
  threshold_m3s: 4,
  threshold_from: 'quantile',
  period: {
    start: '2001-10-01T00:00:00',
    end: '2003-10-01T00:00:00',
    steps: 730,
    measures: {
      mean_m3s: pair(2, 2.1),
      max_m3s: pair(20, peak),
      volume_m3: pair(4e6, 4.4e6),
      q05_m3s: pair(0, 0.01),
      q50_m3s: pair(1, 1),
      q95_m3s: pair(4, 4.4),
      hours_above: pair(96, 120),
    },
  },
  events: {
    windows: [
      {
        start: '2002-01-05T00:00:00',
        end: '2002-01-07T00:00:00',
        runs: pair(20, peak).map((change, i) => ({
          peak_m3s: change,
          peak_time: '2002-01-06T12:00:00',
          peak_shift_hours: -3 * i,
          volume_m3: change,
          above_threshold: true,
        })),
      },
    ],
    cut_off: 1,
    average: [0, 1].map((i) => ({
      events: 1,
      peak_difference_m3s: i * (peak - 20),
      peak_percent_median: i * 5 * (peak - 20),
      peak_higher: i,
      peak_lower: 0,
      shift_hours_median: -3 * i,
      volume_difference_m3: 0,
      volume_percent_median: 0,
    })),
  },
  frequency: [
    { events: 1, per_year: 0.5, difference: 0 },
    { events: 2, per_year: 1, difference: 1 },
  ],
  annual_maxima: {
    years: [
      {
        year: 2002,
        runs: pair(20, peak).map((change) => ({
          peak_m3s: change,
          peak_time: '2002-01-06T12:00:00',
        })),
      },
    ],
    left_out: [2003],
    average: [null, null],
    ranked: [[], []],
  },
})
const analysis = (controlled: boolean | null = true): Analysis => ({
  id: 'x1',
  experiment_id: 'e1',
  created_at: WHEN,
  created_by: 'a',
  algorithm: 'rffm-flood-comparison 1',
  settings: { warmup_days: 365, threshold_quantile: 0.95 },
  runs: ['Now', 'Town'].map((title, position) => ({
    position,
    title,
    scenario_id: `sc${position}`,
    revision: 1,
    job_id: `r${position}`,
    finished_at: WHEN,
    results_sha256: 'c'.repeat(64),
    model: 'wetspa 2.0.0 distributed',
    generator: null,
    runner: '0.6.0',
    inputs: {},
    balance_mm: {},
  })),
  controlled: [
    {
      position: 1,
      controlled,
      checks: [
        { name: 'only_land_cover_differs', passed: controlled, detail: 'Also precip_file.' },
      ],
    },
  ],
  evidence_fits: null,
  points: [point('basin_outlet', null, 25), point('bridge', 3, 30)],
  limitations: ['All differences are between runs of one model.'],
})

function start(path: string, answers: Parameters<typeof fakeApi>[0] = {}) {
  const calls = fakeApi({
    'GET /me': [200, { id: 'a', email: 'ada@example.com', roles: ['modeler'] }],
    'GET /runners': [200, [LAPTOP]],
    'GET /projects/p1': [200, PROJECT],
    'GET /studies/s1': [200, STUDY],
    'GET /experiments/e1': [200, experiment([job('r0'), job('r1')])],
    'GET /analyses/x1': [200, analysis()],
    ...answers,
  })
  return { router: open(path), calls }
}

afterEach(() => vi.unstubAllGlobals())

describe('texts and numbers of a study', () => {
  it('reads lists of subbasins', () => {
    expect(subbasinsOf('1-3, 7,')).toEqual([1, 2, 3, 7])
    expect(subbasinsOf('')).toEqual([])
    for (const wrong of ['a', '3-1', '1 2', '-4']) expect(subbasinsOf(wrong)).toBeNull()
    expect(toggled('1-3', 2)).toBe('1, 3')
    expect(toggled('3', 1)).toBe('1, 3')
  })

  it('writes changes with their direction', () => {
    expect(percentText(25)).toBe('+25 %')
    expect(percentText(-3.14)).toBe('−3.1 %')
    expect(percentText(null)).toMatch(/baseline is 0/)
    expect([shiftText(0), shiftText(-3), shiftText(6)]).toEqual([
      'same time',
      '3 h earlier',
      '6 h later',
    ])
    expect([0, 0.01234, 12.345, 40694400].map(numberText)).toEqual([
      '0',
      '0.0123',
      '12.3',
      '40,694,400',
    ])
  })

  it('makes the name of a folder', () => {
    expect(folderName('  Forêt & Town (2050)! ')).toBe('fore_t_town_2050')
    expect(folderName('…')).toBe('')
  })

  it('refuses a land cover that is not complete', () => {
    expect(readLandCover(undefined)).toBeUndefined()
    expect(() => readLandCover({ kind: 'places', config: 'x' })).toThrow(/not complete/)
    expect(() => readLandCover({ kind: 'alternative', manifest: {} })).toThrow(/not complete/)
  })
})

describe('the page of a study', () => {
  it('is made from a project', async () => {
    const made = vi.fn<(body: unknown) => Answer>(() => [201, STUDY])
    const { router } = start('/scenarios/projects/p1', {
      'GET /projects/p1/studies?limit=100&archived=false': [200, { items: [], next: null }],
      'POST /projects/p1/studies': made,
    })
    const user = userEvent.setup()
    await user.click(await screen.findByText('New study'))
    await user.type(screen.getByLabelText('Name of the study'), 'Towns and floods')
    await user.type(screen.getByLabelText('Research question'), 'Do floods grow with towns?')
    await user.click(screen.getByRole('button', { name: 'Create the study' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/studies/s1'))
    expect(made).toHaveBeenCalledWith({ title: STUDY.title, question: STUDY.question })
  })

  it('keeps what people state apart, and never loses it', async () => {
    const withdrawn = vi.fn((): Answer => [200, STUDY.notes[0]])
    const added = vi.fn<(body: unknown) => Answer>(() => [201, STUDY.notes[0]])
    start('/studies/s1', {
      'POST /studies/s1/notes/n1/withdraw': withdrawn,
      'POST /studies/s1/notes': added,
    })
    const user = userEvent.setup()
    const before = await screen.findByRole('region', { name: 'Hypotheses and assumptions' })
    expect(within(before).getByText('Peaks grow.')).toBeInTheDocument()
    const after = screen.getByRole('region', { name: 'Interpretation' })
    expect(within(after).queryByText('Peaks grow.')).not.toBeInTheDocument()
    await user.type(within(after).getByLabelText(/New interpretation/), 'They do.')
    await user.click(within(after).getByRole('button', { name: 'Add the interpretation' }))
    await waitFor(() =>
      expect(added).toHaveBeenCalledWith({
        kind: 'interpretation',
        text: 'They do.',
        experiment_id: null,
      }),
    )
    await user.click(await screen.findByRole('button', { name: 'Withdraw: Peaks grow.' }))
    await user.click(screen.getByRole('button', { name: 'Yes, withdraw' }))
    await waitFor(() => expect(withdrawn).toHaveBeenCalled())
  })
})

const base64 = (numbers: number[]) =>
  btoa(numbers.map((n) => String.fromCharCode(n & 255, n >> 8)).join(''))
const preview = (name: string, numbers: number[]) => ({
  name,
  title: name,
  unit: '',
  log: false,
  kind: 'classes',
  min: 0,
  max: 13,
  cells: 4,
  ncols: 2,
  nrows: 2,
  cellsize: 30,
  xll: 0,
  yll: 0,
  block: 1,
  width: 2,
  height: 2,
  data: base64(numbers),
})
const mapResult = (step: string, landcover: object) => ({
  format: 'rffm-map-step',
  schema: 1,
  step,
  project: {
    name: 'Mill creek',
    model: 'wetspa',
    crs: 'EPSG:32631',
    steps: [],
    files: ['data/later.asc', 'series/p.csv'],
  },
  previews: [preview('watershed', [1, 2, 3, 3]), preview('landcover_before', [10, 10, 10, 2])],
  tables: [
    {
      name: 'landcover_places',
      title: 'Land cover per subbasin',
      file: '',
      per_subbasin: true,
      columns: [{ key: 'subbasin', label: 'Subbasin', unit: '' }],
      rows: [[1], [2], [3]],
      total: 3,
    },
  ],
  landcover,
})
const PLACES = mapResult('landcover_places', {
  kind: 'places',
  config: 'run/wetspa.json',
  classes: [{ number: 10, name: 'Grasslands', area_km2: 3 }],
  all_classes: [
    { number: 10, name: 'Grasslands' },
    { number: 13, name: 'Urban' },
  ],
  outlets: [1],
  gauges: [
    { name: 'mouth', subbasin: 1 },
    { name: 'bridge', subbasin: 3 },
  ],
  translations: ['project', 'none'],
  limitations: ['Evapotranspiration stays.'],
})
const mapJob = (id: string, step: string, more = {}) =>
  job(id, { type: 'map_step', step, solver: null, config_path: PATH, ...more })

describe('the design of an experiment', () => {
  const PAGE = '/studies/s1/new-experiment'

  it('asks the computer for another land cover', async () => {
    const asked = vi.fn<(body: unknown) => Answer>(() => [201, mapJob('m2', 'landcover')])
    start(PAGE, {
      [JOBS]: [200, [mapJob('m1', 'landcover_places')]],
      'GET /jobs/m1/results': [200, PLACES],
      [CALIBRATIONS]: [200, []],
      'POST /jobs': asked,
    })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText(/Name of the alternative/), 'Upper town')
    const make = screen.getByRole('button', { name: 'Make this land cover' })
    expect(make).toBeDisabled()
    await user.click(screen.getByLabelText(/Grasslands/))
    await user.selectOptions(screen.getByLabelText('What it becomes'), 'Urban')
    await user.type(screen.getByLabelText(/^Subbasins/), '2-3')
    await user.click(make)
    await waitFor(() =>
      expect(asked).toHaveBeenCalledWith({
        type: 'map_step',
        config_path: PATH,
        options: {
          step: 'landcover',
          maps: [],
          set: {
            'landcover.name': 'upper_town',
            'landcover.method': 'convert',
            'landcover.from': '10',
            'landcover.to': 13,
            'landcover.subbasins': '2-3',
            'landcover.upstream': false,
          },
        },
      }),
    )
  })

  it('asks for random draws of a percentage, only from a map tool that knows them', async () => {
    const asked = vi.fn<(body: unknown) => Answer>(() => [201, mapJob('m2', 'landcover')])
    start(PAGE, {
      [JOBS]: [200, [mapJob('m1', 'landcover_places')]],
      'GET /jobs/m1/results': [
        200,
        { ...PLACES, landcover: { ...PLACES.landcover, methods: ['convert', 'map', 'share'] } },
      ],
      [CALIBRATIONS]: [200, []],
      'POST /jobs': asked,
    })
    const user = userEvent.setup()
    await user.type(await screen.findByLabelText(/Name of the alternative/), 'Town')
    await user.click(screen.getByLabelText(/A part of it becomes another/))
    await user.click(screen.getByLabelText(/Grasslands/))
    await user.selectOptions(screen.getByLabelText('What it becomes'), 'Urban')
    await user.click(screen.getByLabelText('In the whole basin'))
    await user.type(screen.getByLabelText('Percentage that changes'), '120')
    expect(screen.getByText('Give a percentage above 0 and up to 100.')).toBeInTheDocument()
    await user.clear(screen.getByLabelText('Percentage that changes'))
    await user.type(screen.getByLabelText('Percentage that changes'), '12.5')
    await user.selectOptions(screen.getByLabelText(/^Which cells/), 'Random cells')
    await user.clear(screen.getByLabelText(/^Draws/))
    await user.type(screen.getByLabelText(/^Draws/), '3')
    const seed = screen.getByLabelText(/^Seed/)
    await user.clear(seed)
    await user.type(seed, '2147483646')
    expect(screen.getByText(/at most/)).toBeInTheDocument()
    await user.clear(seed)
    await user.type(seed, '1')
    await user.click(screen.getByRole('button', { name: 'Make these 3 land covers' }))
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(3))
    const sets = asked.mock.calls.map(
      ([body]) => (body as { options: { set: Record<string, unknown> } }).options.set,
    )
    expect(sets.map((set) => [set['landcover.name'], set['landcover.seed']])).toEqual([
      ['town_1', 1],
      ['town_2', 2],
      ['town_3', 3],
    ])
    expect(sets[0]).toMatchObject({
      'landcover.method': 'share',
      'landcover.percent': 12.5,
      'landcover.percent_of': 'class',
      'landcover.rule': 'random',
    })
  })

  it('shows what was asked and what whole cells made of it', async () => {
    const share = {
      eligible_cells: 20,
      of_cells: 20,
      asked_cells: 5.1,
      cells: 5,
      achieved_percent: 25,
      equal_cells: 4,
      equal_taken: 2,
    }
    const recipe = { percent: 25.5, percent_of: 'class', rule: 'flattest' }
    start(PAGE, {
      [JOBS]: [200, [mapJob('m2', 'landcover'), mapJob('m1', 'landcover_places')]],
      'GET /jobs/m1/results': [200, PLACES],
      'GET /jobs/m2/results': [
        200,
        mapResult('landcover', { kind: 'alternative', manifest: { ...COVER, recipe, share } }),
      ],
      [CALIBRATIONS]: [200, []],
    })
    expect(await screen.findByText(/Asked for 25.5 % of the cells/)).toHaveTextContent(
      'reached 25 % with 5 whole cells. The flattest cells changed first. 4 cells were equal for the last 2 places',
    )
    // This map tool does not know percentages.
    expect(screen.queryByLabelText(/A part of it/)).not.toBeInTheDocument()
  })

  it('saves the plan with its places and the calibration as evidence', async () => {
    const made = vi.fn<(body: unknown) => Answer>(() => [201, experiment([null, null])])
    const { router } = start(PAGE, {
      [JOBS]: [200, [mapJob('m2', 'landcover'), mapJob('m1', 'landcover_places')]],
      'GET /jobs/m1/results': [200, PLACES],
      'GET /jobs/m2/results': [
        200,
        mapResult('landcover', { kind: 'alternative', manifest: COVER }),
      ],
      [CALIBRATIONS]: [
        200,
        [job('c1', { type: 'calibrate_basin' }), job('c0', { status: 'failed' })],
      ],
      'GET /jobs/c1/results': [200, CALIBRATION],
      'POST /studies/s1/experiments': made,
    })
    const user = userEvent.setup()
    expect(await screen.findByText(/0.5 km²/, { selector: 'strong' })).toBeInTheDocument()
    // The mouth is the outlet of the basin, which is compared anyway.
    expect(screen.queryByText('mouth')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Outlet of subbasin'), '2')
    await user.click(screen.getByRole('button', { name: 'Add this place' }))
    await user.click(await screen.findByLabelText(/Calibration of/))
    expect(await screen.findByText(/NSE 0.8 and KGE 0.7/)).toHaveTextContent('no validation')
    await user.type(screen.getByLabelText('Name of the experiment'), 'Upper town')
    await user.click(screen.getByRole('button', { name: 'Save the experiment' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/experiments/e1'))
    expect(made).toHaveBeenCalledWith({
      title: 'Upper town',
      config_path: 'creek/run/calibrations/a/calibrated.json',
      model: 'distributed',
      baseline_title: 'Present land cover',
      alternatives: [{ title: 'upper town', landcover_job_id: 'm2' }],
      points: [
        { name: 'bridge', subbasin: 3 },
        { name: 'subbasin_2', subbasin: 2 },
      ],
      calibration_job_id: 'c1',
    })
  })

  it('says what to do when the map tool is too old', async () => {
    const failed = mapJob('m1', 'landcover_places', {
      status: 'failed',
      error: "unknown step 'landcover_places'",
    })
    start(PAGE, { [JOBS]: [200, [failed]] })
    expect(await screen.findByText(/map tool is too old/)).toBeInTheDocument()
  })
})

const N = 2
const CALIBRATION = {
  format: 'rffm-calibration',
  schema: 1,
  folder: 'creek/run/calibrations/a',
  periods: { calibration: ['2001-01-01', '2004-12-31'], validation: null },
  runs: [
    { name: 'calibrated', model: 'semi', calibration: { nse: 0.8, kge: 0.7 }, validation: null },
  ],
  parameters: [],
  sensitivity: { parameters: [] },
  results: {
    format: 'rffm-results',
    schema: 1,
    basin: { name: 'Mill creek', cells: 4, subbasins: 3, area_km2: 1 },
    model: { variant: 'semi' },
    dt_hours: 24,
    time: ['2001-01-01T00:00', '2001-01-02T00:00'],
    rain_mm: Array(N).fill(0),
    discharge: Object.fromEntries(
      ['q', 'qs', 'qi', 'qg'].map((key) => [`${key}_m3s`, Array(N).fill(1)]),
    ),
    balance_mm: Object.fromEntries(
      ['rain', 'et', 'surface_runoff', 'interflow', 'groundwater_flow'].map((k) => [`${k}_mm`, 1]),
    ),
  },
}

describe('the page of an experiment', () => {
  it('starts the runs, and only then lets them be compared', async () => {
    const started = vi.fn((): Answer => [200, experiment([job('r0'), job('r1')])])
    const { router } = start('/experiments/e1', {
      'GET /experiments/e1': () => [
        200,
        started.mock.calls.length ? experiment([job('r0'), job('r1')]) : experiment([null, null]),
      ],
      'POST /experiments/e1/runs': started,
      'POST /experiments/e1/analyses': (body) => {
        expect(body).toEqual({
          warmup_days: 200,
          threshold_quantile: 0.95,
          separation_hours: 72,
          water_year_month: 10,
          time_label: 'start',
        })
        return [201, analysis()]
      },
    })
    const user = userEvent.setup()
    expect(await screen.findByText(/baseline was not evaluated/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Compare the runs' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start all 2 runs' }))
    const warmup = await screen.findByLabelText(/Days to leave out/)
    expect(screen.queryByRole('button', { name: /Start/ })).not.toBeInTheDocument()
    await user.clear(warmup)
    await user.type(warmup, '200')
    await user.click(screen.getByRole('button', { name: 'Compare the runs' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/analyses/x1'))
  })
})

describe('the page of a comparison', () => {
  it('shows every change with its size, at each place', async () => {
    start('/analyses/x1')
    const user = userEvent.setup()
    expect(await screen.findByText(/nothing but the planned land cover/)).toBeInTheDocument()
    const period = screen.getByRole('region', { name: 'Whole period' })
    const row = (name: RegExp) => within(period).getByRole('row', { name })
    expect(row(/^Highest flow/)).toHaveTextContent('20')
    expect(row(/^Highest flow/)).toHaveTextContent('25+25 %')
    expect(row(/^Volume/)).toHaveTextContent('4.4+10 %')
    expect(row(/^Median flow/)).toHaveTextContent('the same')
    // A percentage of zero does not exist.
    expect(row(/^Low flow/)).toHaveTextContent('0.01+0.01')
    expect(screen.getByRole('region', { name: 'Every flood' })).toHaveTextContent('3 h earlier')
    expect(screen.getByText(/1 water year is too few/)).toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Place'), 'bridge (outlet of subbasin 3)')
    expect(
      within(screen.getByRole('region', { name: 'Whole period' })).getByRole('row', {
        name: /^Highest flow/,
      }),
    ).toHaveTextContent('30+50 %')
    expect(screen.getByRole('link', { name: 'report.md' })).toHaveAttribute(
      'href',
      expect.stringContaining('/analyses/x1/files/report.md'),
    )
  })

  it('shows the range over random draws', async () => {
    const spread = { lowest: 20, median: 40, highest: 50 }
    const points = ['basin_outlet', 'bridge'].map((name) => ({
      name,
      peak_percent_median: null,
      max_percent: spread,
      volume_percent: spread,
    }))
    const draws = [{ positions: [1], points }]
    start('/analyses/x1', { 'GET /analyses/x1': [200, { ...analysis(), draws }] })
    const range = await screen.findByRole('region', { name: 'Range of Town' })
    expect(
      within(range).getByRole('row', { name: /^Outlet of the basin Highest flow/ }),
    ).toHaveTextContent('+20 %+40 %+50 %')
    expect(within(range).getAllByText('unknown')).toHaveLength(6)
    expect(screen.getByText(/not a confidence interval/)).toBeInTheDocument()
  })

  it('keeps results, hypotheses and interpretation in parts of their own', async () => {
    start('/analyses/x1')
    const results = await screen.findByRole('region', { name: 'Calculated results' })
    expect(within(results).queryByText('Peaks grow.')).not.toBeInTheDocument()
    const mine = screen.getByRole('region', { name: 'Your hypotheses and assumptions' })
    expect(within(mine).getByText('Peaks grow.')).toBeInTheDocument()
    expect(within(mine).queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.getByLabelText(/New interpretation/)).toBeInTheDocument()
  })

  it('warns when something else differs too', async () => {
    start('/analyses/x1', { 'GET /analyses/x1': [200, analysis(false)] })
    expect(await screen.findByText(/something else differs too/)).toBeInTheDocument()
    expect(screen.getByText(/cannot be ascribed to the land cover/)).toBeInTheDocument()
    expect(screen.getByText(/Also precip_file/)).toBeInTheDocument()
  })
})
