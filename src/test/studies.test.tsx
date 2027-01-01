import { fireEvent, screen, waitFor, within } from '@testing-library/react'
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
import { givenText, readWeather, type Climate } from '../data/weather'
import { tidied, type PlaceValidation } from '../data/measured'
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

/** As the map tool made it for an invented basin. */
const CLIMATE = {
  name: 'warm',
  generator: 'rffm-data-pipeline 0.1.0',
  identity: 'bcc9688757f600dbba006cbd7346b74c02f065ac982c437d3d3811e7cf20ddcd',
  kind: 'perturbed',
  recipe: {
    name: 'warm',
    method: 'change',
    precipitation: [10.0],
    temperature: [2.0],
    pet: 'ratio',
  },
  period: {
    first_step: '2001-01-01T00:00',
    last_step: '2007-12-31T21:00',
    dt_hours: 3,
    steps: 20448,
  },
  pet_formula: 'oudin',
  pet_factors: { lowest: 1.083177, highest: 1.202218 },
  rain_factors: { lowest: 1.1, highest: 1.1 },
  temperature_shifts: { lowest: 2.0, highest: 2.0 },
  change: [
    {
      variable: 'precipitation',
      unit: 'mm/year',
      before: 957.6896,
      after: 1053.459,
      difference: 95.76896,
      percent: 10.0,
    },
    {
      variable: 'pet',
      unit: 'mm/year',
      before: 694.555,
      after: 767.2954,
      difference: 72.74035,
      percent: 10.47294,
    },
    {
      variable: 'temperature',
      unit: '°C',
      before: 11.99439,
      after: 13.99439,
      difference: 2.0,
      percent: null,
    },
  ],
  months: [
    {
      month: 1,
      precipitation_before: 78.45277,
      pet_before: 7.821115,
      temperature_before: 5.154839,
      precipitation_after: 86.29805,
      pet_after: 9.398013,
      temperature_after: 7.154839,
    },
    {
      month: 2,
      precipitation_before: 93.23832,
      pet_before: 11.15461,
      temperature_before: 5.810914,
      precipitation_after: 102.5622,
      pet_after: 13.20636,
      temperature_after: 7.810914,
    },
  ],
  years: [
    {
      year: 2001,
      whole: true,
      precipitation_before: 886.4814,
      pet_before: 693.5614,
      temperature_before: 12.02247,
      precipitation_after: 975.1295,
      pet_after: 766.0715,
      temperature_after: 14.02247,
    },
    {
      year: 2002,
      whole: true,
      precipitation_before: 1048.54,
      pet_before: 693.0967,
      temperature_before: 11.97534,
      precipitation_after: 1153.394,
      pet_after: 765.7205,
      temperature_after: 13.97534,
    },
  ],
  trends: {},
  tables: [
    {
      input: 'precip_file',
      variable: 'precipitation',
      file: 'climate-alternatives/warm/tables/P.txt',
      values: 61344,
      changed: 8418,
      sha256_before: 'd87e35b04485472c5b98d765a263631ce08fefcda807b1a26cab936295bb91f5',
      sha256_after: 'bad57b98dfb2381aa1e385f2851cbc8ba72472189a9aea74c9aecd8988c0cf78',
    },
    {
      input: 'pet_file',
      variable: 'pet',
      file: 'climate-alternatives/warm/tables/PET.txt',
      values: 40896,
      changed: 40896,
      sha256_before: '7748cfb71c59c74ae5a6435c74abdc65d81fdf2a7a8ee5b31c8d9ece3d1721a0',
      sha256_after: '819334e89648d0ec52bdebe17ab8a680e65c1ec9d43f8977a978a257fcc17dda',
    },
  ],
  notes: [
    'This model has no snow in its settings, so temperature only works through evapotranspiration',
  ],
  limitations: [
    'No probability belongs to this weather. It is not a projection of a climate model.',
  ],
} satisfies Climate
const TREND = {
  years: 12,
  first_year: 2001,
  last_year: 2012,
  mean: 900,
  middle: 2006.5,
  slope: -10,
  slope_low: -25,
  slope_high: 5,
  sen_slope: -9,
  mann_kendall_p: 0.2,
  residual_correlation: 0.1,
  correlation_limit: 0.57,
}
const SERIES = {
  kind: 'series',
  pet: { computed: null, choices: ['ratio', 'percent', 'unchanged'] },
  temperature: 'table',
  snow: false,
  years: Array.from({ length: 12 }, (_, i) => ({
    year: 2001 + i,
    whole: true,
    precipitation: 950 - 10 * i,
    pet: 600,
    temperature: 11,
  })),
  months: [{ month: 1, precipitation: 80, pet: 10, temperature: 3 }],
  trends: { precipitation: TREND, temperature: null },
  min_years: 10,
  normal_years: 30,
  max_percent: 200,
  max_degrees: 10,
  limitations: [],
}

describe('texts and numbers of a study', () => {
  it('leaves out rows without a measurement', () => {
    const text =
      'time,value\r\n2001-01-01,1.5\n2001-01-02,\n2001-01-03T00:00,-999\n\n2001-01-04 06:00,0\n'
    expect(tidied(text)).toEqual({
      text: 'time,value\n2001-01-01T00:00,1.5\n2001-01-04 06:00,0',
      rows: 2,
      missing: 2,
    })
  })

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

describe('another weather', () => {
  it('writes what was given', () => {
    expect(givenText([10], '%')).toBe('+10 % in every month')
    expect(givenText([0], '°C')).toBe('no change')
    expect(givenText([1.5, 0, ...Array<number>(10).fill(-1)], '°C')).toMatch(
      /^Jan \+1.5 °C, Feb no change, Mar −1 °C/,
    )
  })

  it('refuses what is not complete', () => {
    expect(readWeather(undefined)).toBeUndefined()
    expect(() => readWeather({ kind: 'series' })).toThrow(/not complete/)
    expect(() => readWeather({ kind: 'alternative', manifest: {} })).toThrow(/not complete/)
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

const WEATHER_NOW = { landcover: undefined, climate: SERIES }
const otherWeather = {
  landcover: undefined,
  climate: { kind: 'alternative', manifest: CLIMATE },
}

describe('the design of an experiment', () => {
  const PAGE = '/studies/s1/new-experiment?step=change'
  const landCover = () => screen.findByRole('button', { name: /^The land cover/ })
  const weather = () => screen.findByRole('button', { name: /^The weather/ })
  const sets = (asked: { mock: { calls: unknown[][] } }) =>
    asked.mock.calls.map(
      ([body]) => (body as { options: { set: Record<string, unknown> } }).options.set,
    )
  afterEach(() => sessionStorage.clear())

  it('begins with one thing to do, and opens the other steps when the model is read', async () => {
    const asked = vi.fn<(body: unknown) => Answer>(() => [201, mapJob('m1', 'landcover_places')])
    start('/studies/s1/new-experiment', { [JOBS]: [200, []], 'POST /jobs': asked })
    const user = userEvent.setup()
    const read = await screen.findByRole('button', { name: 'Read the model from my computer' })
    expect(screen.getByRole('button', { name: /What changes/ })).toBeDisabled()
    await user.click(read)
    expect(asked.mock.calls[0]![0]).toMatchObject({ options: { step: 'landcover_places' } })
  })

  it('leads to what is missing, and then asks the computer for another land cover', async () => {
    const asked = vi.fn<(body: unknown) => Answer>(() => [201, mapJob('m2', 'landcover')])
    start(PAGE, {
      [JOBS]: [200, [mapJob('m1', 'landcover_places')]],
      'GET /jobs/m1/results': [200, PLACES],
      [CALIBRATIONS]: [200, []],
      'POST /jobs': asked,
    })
    const user = userEvent.setup()
    await user.click(await landCover())
    const make = screen.getByRole('button', { name: 'Make this land cover' })
    await user.click(make)
    expect(screen.getByRole('alert')).toHaveTextContent('Tick at least one land cover.')
    expect(screen.getByLabelText(/Grasslands/)).toHaveFocus()
    await user.click(screen.getByLabelText(/Grasslands/))
    await user.click(make)
    expect(screen.getByLabelText(/…becomes/)).toHaveFocus()
    await user.selectOptions(screen.getByLabelText(/…becomes/), 'Urban')
    await user.click(screen.getByLabelText(/In some subbasins/))
    await user.click(make)
    expect(screen.getByLabelText(/^Subbasins/)).toHaveFocus()
    await user.type(screen.getByLabelText(/^Subbasins/), '2-3')
    expect(asked).not.toHaveBeenCalled()
    // The name comes by itself.
    expect(screen.getByLabelText('Its name')).toHaveValue('Grasslands to Urban in subbasins 2-3')
    await user.click(make)
    await waitFor(() =>
      expect(asked).toHaveBeenCalledWith({
        type: 'map_step',
        config_path: PATH,
        options: {
          step: 'landcover',
          maps: [],
          set: {
            'landcover.name': 'grasslands_to_urban_in_subbasins_2_3',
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

  it('offers only the land cover that is in the chosen subbasins', async () => {
    const column = (key: string) => ({ key, label: key, unit: '' })
    const two = {
      ...PLACES,
      tables: [
        {
          ...PLACES.tables[0]!,
          columns: ['subbasin', 'flows_to', 'area_km2', 'class_10', 'class_17'].map(column),
          rows: [
            [1, null, 2, 50, 50],
            [2, 1, 2, 100, 0],
            [3, 2, 1, 100, 0],
          ],
        },
      ],
      landcover: {
        ...PLACES.landcover,
        classes: [
          { number: 10, name: 'Grasslands', area_km2: 4 },
          { number: 17, name: 'Water Bodies', area_km2: 1 },
        ],
      },
    }
    start(PAGE, {
      [JOBS]: [200, [mapJob('m1', 'landcover_places')]],
      'GET /jobs/m1/results': [200, two],
      [CALIBRATIONS]: [200, []],
    })
    const user = userEvent.setup()
    await user.click(await landCover())
    await user.click(screen.getByLabelText(/Water Bodies/))
    await user.click(screen.getByLabelText(/Grasslands/))
    await user.selectOptions(screen.getByLabelText(/…becomes/), 'Urban')
    expect(screen.getByText('Water Bodies becomes Urban too.')).toBeInTheDocument()
    await user.click(screen.getByLabelText(/In some subbasins/))
    await user.type(screen.getByLabelText(/^Subbasins/), '2')
    await user.click(screen.getByLabelText(/everything upstream/))
    expect(screen.getByText(/Chosen: 2 of 3/)).toBeInTheDocument()
    expect(screen.getByText('Not in these subbasins: Water Bodies.')).toBeInTheDocument()
    expect(screen.getByLabelText(/Grasslands/).closest('label')).toHaveTextContent('3 km²')
    expect(screen.queryByText(/becomes Urban too/)).not.toBeInTheDocument()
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
    await user.click(await landCover())
    await user.click(screen.getByLabelText(/A part of it becomes another/))
    await user.click(screen.getByLabelText(/Grasslands/))
    await user.selectOptions(screen.getByLabelText(/…becomes/), 'Urban')
    const percent = screen.getByLabelText(/^Percentage that changes/)
    await user.type(percent, '120')
    await user.selectOptions(screen.getByLabelText(/^Which cells/), 'Random cells')
    await user.clear(screen.getByLabelText(/^Draws/))
    await user.type(screen.getByLabelText(/^Draws/), '3')
    const make = screen.getByRole('button', { name: 'Make these 3 land covers' })
    await user.click(make)
    expect(screen.getByText('Give a percentage above 0 and up to 100.')).toBeInTheDocument()
    await user.clear(percent)
    await user.type(percent, '12.5')
    const seed = screen.getByLabelText(/^Seed/)
    await user.clear(seed)
    await user.type(seed, '2147483646')
    expect(screen.getByText(/at most/)).toBeInTheDocument()
    await user.clear(seed)
    await user.type(seed, '1')
    const name = screen.getByLabelText('Its name')
    await user.clear(name)
    await user.type(name, 'Town')
    await user.click(make)
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(3))
    expect(sets(asked).map((set) => [set['landcover.name'], set['landcover.seed']])).toEqual([
      ['town_1', 1],
      ['town_2', 2],
      ['town_3', 3],
    ])
    expect(sets(asked)[0]).toMatchObject({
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
    const user = userEvent.setup()
    // What was made before is not in a new experiment by itself.
    await user.click(await screen.findByRole('button', { name: 'Use upper town' }))
    expect(screen.getByText(/Asked for 25.5 % of the cells/)).toHaveTextContent(
      'reached 25 % with 5 whole cells. The flattest cells changed first. 4 cells were equal for the last 2 places',
    )
    await user.click(screen.getByRole('button', { name: /^Add another land cover/ }))
    // This map tool does not know percentages.
    expect(screen.queryByLabelText(/A part of it/)).not.toBeInTheDocument()
  })

  it('tells what the computer does, and for how long', async () => {
    const running = mapJob('m2', 'landcover', { status: 'running', finished_at: null })
    const before = mapJob('m0', 'landcover', { finished_at: '2026-12-31T10:02:41Z' })
    start(PAGE, {
      [JOBS]: [200, [running, before, mapJob('m1', 'landcover_places')]],
      'GET /jobs/m1/results': [200, PLACES],
      'GET /jobs/m0/results': [
        200,
        mapResult('landcover', { kind: 'alternative', manifest: COVER }),
      ],
      [CALIBRATIONS]: [200, []],
    })
    // The page is drawn anew when the model is loaded.
    await screen.findByRole('heading', { name: 'Your experiment' })
    const work = await screen.findByRole('region', { name: 'Making the other land cover' })
    expect(within(work).getByText(/Busy for/)).toHaveTextContent('The last time took 2 min 41 s.')
    expect(within(work).getByText(/you go on with “Next”/)).toBeInTheDocument()
    expect(within(work).getByRole('button', { name: 'Cancel' })).toBeEnabled()
  })

  const withCover = {
    [JOBS]: [200, [mapJob('m2', 'landcover'), mapJob('m1', 'landcover_places')]],
    'GET /jobs/m1/results': [200, PLACES],
    'GET /jobs/m2/results': [200, mapResult('landcover', { kind: 'alternative', manifest: COVER })],
    [CALIBRATIONS]: [
      200,
      [job('c1', { type: 'calibrate_basin' }), job('c0', { status: 'failed' })],
    ],
    'GET /jobs/c1/results': () => [200, CALIBRATION] as Answer,
  } satisfies Parameters<typeof fakeApi>[0]

  it('saves the plan with its places and the calibration, and starts the runs', async () => {
    const made = vi.fn<(body: unknown) => Answer>(() => [201, experiment([null, null])])
    const started = vi
      .fn<() => Answer>()
      .mockReturnValueOnce([409, { code: 'conflict', title: 'No', detail: 'Too many runs today.' }])
      .mockReturnValue([200, experiment([job('r0'), job('r1')])])
    const { router } = start('/studies/s1/new-experiment', {
      ...withCover,
      'POST /studies/s1/experiments': made,
      'POST /experiments/e1/runs': started,
    })
    const user = userEvent.setup()
    await user.click(await screen.findByLabelText(/Calibration of/))
    expect(await screen.findByText(/NSE 0.8 and KGE 0.7/)).toHaveTextContent('no validation')
    await user.click(screen.getByRole('button', { name: /Check and start/ }))
    // The last step leads back to what is missing.
    await user.click(screen.getByRole('button', { name: 'Choose what changes' }))
    await user.click(screen.getByRole('button', { name: 'Use upper town' }))
    await user.click(screen.getByRole('button', { name: 'Next: Where to compare' }))
    // The mouth is the outlet of the basin, which is compared anyway.
    expect(screen.queryByText('mouth')).not.toBeInTheDocument()
    await user.selectOptions(screen.getByLabelText('Outlet of subbasin'), '2')
    await user.click(screen.getByRole('button', { name: 'Add this place' }))
    await user.click(screen.getByRole('button', { name: 'Next: Check and start' }))
    expect(screen.getByLabelText('Name of the experiment')).toHaveValue('upper town')
    await user.clear(screen.getByLabelText('Name of the experiment'))
    await user.type(screen.getByLabelText('Name of the experiment'), 'Upper town')
    await user.click(screen.getByRole('button', { name: 'Save and start the 2 runs' }))
    expect(await screen.findByText(/is saved, but its runs did not start/)).toBeInTheDocument()
    expect(screen.getByText(/Too many runs today/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start the 2 runs' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/experiments/e1'))
    // It is saved only once.
    expect(made.mock.calls).toEqual([
      [
        {
          title: 'Upper town',
          config_path: 'creek/run/calibrations/a/calibrated.json',
          model: 'distributed',
          baseline_title: 'Present',
          alternatives: [{ title: 'upper town', landcover_job_id: 'm2' }],
          points: [
            { name: 'bridge', subbasin: 3 },
            { name: 'subbasin_2', subbasin: 2 },
          ],
          calibration_job_id: 'c1',
        },
      ],
    ])
    expect(started).toHaveBeenCalledTimes(2)
  })

  it('begins a changed copy with the choices of the first', async () => {
    const recipe = {
      method: 'convert',
      from: [10],
      to: 13,
      subbasins: [1, 2, 3],
      upstream: true,
    }
    const asked = vi.fn<(body: unknown) => Answer>(() => [201, mapJob('m3', 'landcover')])
    start('/studies/s1/new-experiment?copy=e1&step=change', {
      ...withCover,
      'GET /jobs/m2/results': [
        200,
        mapResult('landcover', { kind: 'alternative', manifest: { ...COVER, recipe } }),
      ],
      'POST /jobs': asked,
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Make a changed copy' }))
    expect(screen.getByLabelText(/^Subbasins/)).toHaveValue('1-3')
    expect(screen.getByLabelText(/Grasslands/)).toBeChecked()
    await user.clear(screen.getByLabelText(/^Subbasins/))
    await user.type(screen.getByLabelText(/^Subbasins/), '2')
    await user.click(screen.getByRole('button', { name: 'Make this land cover' }))
    await waitFor(() => expect(asked).toHaveBeenCalled())
    expect(sets(asked)[0]).toMatchObject({
      'landcover.from': '10',
      'landcover.to': 13,
      'landcover.subbasins': '2',
      'landcover.upstream': true,
    })
  })

  const weatherJobs = {
    [JOBS]: [200, [mapJob('w1', 'climate_series'), mapJob('m1', 'landcover_places')]],
    'GET /jobs/m1/results': [200, PLACES],
    'GET /jobs/w1/results': [200, { ...mapResult('climate_series', {}), ...WEATHER_NOW }],
    [CALIBRATIONS]: [200, []],
  } satisfies Parameters<typeof fakeApi>[0]

  it('asks for another weather, and makes the person choose what evaporation does', async () => {
    const asked = vi.fn<(body: unknown) => Answer>(() => [201, mapJob('w2', 'climate')])
    start(PAGE, { ...weatherJobs, 'POST /jobs': asked })
    const user = userEvent.setup()
    await user.click(await weather())
    const make = screen.getByRole('button', { name: 'Make this weather' })
    await user.click(make)
    expect(screen.getByLabelText(/^Rainfall, %/)).toHaveFocus()
    expect(screen.getByRole('alert')).toHaveTextContent('Give more or less rain')
    await user.type(screen.getByLabelText(/^Temperature, °C/), '2,5')
    expect(screen.getByRole('alert')).toHaveTextContent('with a point and not a comma')
    await user.click(screen.getByLabelText('Another value for each month'))
    await user.clear(screen.getAllByLabelText('Jan')[1]!)
    await user.type(screen.getAllByLabelText('Jul')[1]!, '2.5')
    await user.type(screen.getAllByLabelText('Aug')[0]!, '-10')
    await user.click(make)
    expect(screen.getByRole('alert')).toHaveTextContent('Choose one of these.')
    expect(asked).not.toHaveBeenCalled()
    await user.click(screen.getByLabelText(/Let the measured series follow/))
    await user.click(make)
    await waitFor(() => expect(asked).toHaveBeenCalled())
    expect(asked.mock.calls[0]![0]).toMatchObject({
      options: {
        step: 'climate',
        set: {
          'climate.name': 'change_per_month',
          'climate.method': 'change',
          'climate.precipitation': '0,0,0,0,0,0,0,-10,0,0,0,0',
          'climate.temperature': '0,0,0,0,0,0,2.5,0,0,0,0,0',
          'climate.pet': 'ratio',
        },
      },
    })
  })

  it('names more and less rain differently', async () => {
    const asked = vi.fn<(body: unknown) => Answer>(() => [201, mapJob('w2', 'climate')])
    start(PAGE, { ...weatherJobs, 'POST /jobs': asked })
    const user = userEvent.setup()
    await user.click(await weather())
    await user.type(screen.getByLabelText(/^Rainfall, %/), '-10')
    expect(screen.getByLabelText('Its name')).toHaveValue('Rain -10 %')
    await user.click(screen.getByRole('button', { name: 'Make this weather' }))
    await waitFor(() => expect(asked).toHaveBeenCalled())
    expect(sets(asked)[0]).toMatchObject({
      'climate.name': 'rain_minus_10',
      'climate.precipitation': '-10',
      'climate.pet': 'unchanged',
    })
  })

  it('shows a trend with its uncertainty before it is removed', async () => {
    const asked = vi.fn<(body: unknown) => Answer>(() => [201, mapJob('w2', 'climate')])
    start(PAGE, { ...weatherJobs, 'POST /jobs': asked })
    const user = userEvent.setup()
    await user.click(await weather())
    const trends = await screen.findByRole('region', { name: 'Trends' })
    expect(within(trends).getByRole('row', { name: /^Rainfall/ })).toHaveTextContent(
      '2001 to 2012−10−25 to +5−90.2',
    )
    expect(screen.getByText(/can be chance. 12 years are too few/)).toBeInTheDocument()
    await user.click(screen.getByLabelText(/The record without its trend/))
    // Only the trend that is known can go.
    expect(within(screen.getByLabelText('Trend to remove')).getAllByRole('option')).toHaveLength(1)
    await user.selectOptions(screen.getByLabelText(/Year of reference/), '2005')
    await user.click(screen.getByRole('button', { name: 'Make this weather' }))
    await waitFor(() => expect(asked).toHaveBeenCalled())
    expect(sets(asked)[0]).toMatchObject({
      'climate.name': 'no_trend_as_2005',
      'climate.method': 'detrend',
      'climate.remove': 'precipitation',
      'climate.reference': 2005,
      'climate.pet': 'unchanged',
    })
  })

  it('crosses a land cover with a weather', async () => {
    const made = vi.fn<(body: unknown) => Answer>(() => [201, experiment([null, null])])
    start(PAGE, {
      ...weatherJobs,
      [JOBS]: [
        200,
        [mapJob('w2', 'climate'), mapJob('m2', 'landcover'), mapJob('m1', 'landcover_places')],
      ],
      'GET /jobs/m2/results': [
        200,
        mapResult('landcover', { kind: 'alternative', manifest: COVER }),
      ],
      'GET /jobs/w2/results': [200, { ...mapResult('climate', {}), ...otherWeather }],
      'POST /studies/s1/experiments': made,
    })
    const user = userEvent.setup()
    await user.click(await screen.findByRole('button', { name: 'Use upper town' }))
    await user.click(await screen.findByRole('button', { name: 'Use warm' }))
    expect(screen.getByText(/Rainfall: \+10 % in every month/)).toBeInTheDocument()
    expect(screen.getAllByText(/not a projection of a climate model/).length).toBeGreaterThan(0)
    await user.click(screen.getByLabelText(/Also run each land cover together/))
    await user.click(screen.getByRole('button', { name: /Check and start/ }))
    expect(screen.getByLabelText('Name of the experiment')).toHaveValue('upper town and warm')
    await user.click(screen.getByRole('button', { name: 'Only save it' }))
    await waitFor(() => expect(made).toHaveBeenCalled())
    expect(made.mock.calls[0]![0]).toMatchObject({
      alternatives: [
        { title: 'upper town', landcover_job_id: 'm2' },
        { title: 'warm', climate_job_id: 'w2' },
        { title: 'upper town + warm', landcover_job_id: 'm2', climate_job_id: 'w2' },
      ],
    })
  })

  it('leads to the maps when they are not finished', async () => {
    const failed = mapJob('m1', 'landcover_places', {
      status: 'failed',
      error: 'first finish the model of the present land cover',
    })
    start(PAGE, { [JOBS]: [200, [failed]] })
    expect(
      await screen.findByRole('link', { name: 'Finish the maps of this basin' }),
    ).toHaveAttribute('href', `/prepare?project=${encodeURIComponent(PATH)}`)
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
    const now = await screen.findByRole('region', { name: 'What to do now' })
    expect(within(now).getByText(/The plan is saved/)).toBeInTheDocument()
    expect(screen.getByText(/no calibration with this experiment/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Compare the runs' })).not.toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Start all 2 runs' }))
    const warmup = await screen.findByLabelText(/Days to leave out/)
    expect(screen.queryByRole('button', { name: /Start/ })).not.toBeInTheDocument()
    await user.clear(warmup)
    await user.type(warmup, '200')
    expect(screen.getByRole('button', { name: 'Compare the runs' })).toBeEnabled()
    await user.click(screen.getByRole('button', { name: 'Compare with these settings' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/analyses/x1'))
  })
})

describe('runs that go on', () => {
  it('tell how far they are, and when all of them are ready', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.parse('2026-12-31T10:01:00Z') })
    const going = job('r0', { status: 'running', finished_at: null })
    start('/experiments/e1', {
      'GET /experiments/e1': [
        200,
        experiment([going, job('r1', { status: 'queued', started_at: null, finished_at: null })]),
      ],
      'GET /jobs/r0': [
        200,
        {
          ...going,
          log: [],
          options: null,
          progress: { step: 'simulation', done: 25, total: 100, seconds_left: 180 },
        },
      ],
    })
    expect(await screen.findByText('Calculating the flow: 25%')).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name: 'Progress of this run' })).toHaveValue(25)
    // 60 s are behind it, so a whole run takes 4 minutes.
    expect(screen.getByText(/Busy for 1 min 00 s/)).toHaveTextContent(
      'About 3 min 00 s left. With the run that waits: about 7 min 00 s.',
    )
    vi.useRealTimers()
  })
})

describe('runs that are missing', () => {
  it('can be left out of a comparison, and are named before', async () => {
    const third = { ...experiment([job('r0'), job('r1')]).members[1]!, position: 2, title: 'Both' }
    const plan = experiment([job('r0'), job('r1')])
    const made = vi.fn<(body: unknown) => Answer>(() => [201, analysis()])
    start('/experiments/e1', {
      'GET /experiments/e1': [
        200,
        { ...plan, members: [...plan.members, { ...third, run: null }] },
      ],
      'POST /experiments/e1/analyses': made,
    })
    const user = userEvent.setup()
    expect((await screen.findAllByText('Not finished: Both.')).length).toBe(2)
    await user.click(screen.getByRole('button', { name: 'Compare the runs' }))
    await waitFor(() => expect(made).toHaveBeenCalled())
    expect(made.mock.calls[0]![0]).toMatchObject({ allow_missing: true, warmup_days: 365 })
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

  it('tells two drivers apart, and never an interaction from three runs', async () => {
    const effect = (value: number) => ({ value, percent: value })
    const highest = {
      measure: 'max_m3s',
      unit: 'm3/s',
      baseline: 100,
      land_cover_run: 120,
      weather_run: 130,
      both_run: 165,
      land_cover: effect(20),
      land_cover_in_other_weather: effect(35),
      weather: effect(30),
      weather_with_other_land_cover: effect(45),
      combined: effect(65),
      interaction: effect(15),
      interaction_pairs: null,
    }
    const yearly = {
      ...highest,
      measure: 'annual_maximum',
      interaction_pairs: { pairs: 8, higher: 7, lower: 1, interval: [5, 25], refused: null },
    }
    const full = {
      land_cover: { title: 'Town', position: 1 },
      weather: { title: 'Wet', position: 2 },
      both: { title: 'Town + wet', position: 3 },
      controlled: true,
      unavailable: [],
      places: [{ name: 'basin_outlet', measures: [highest, yearly] }],
    }
    const part = {
      ...full,
      both: { title: 'Town + dry', position: null },
      controlled: null,
      unavailable: ['Town + dry has no finished run'],
      places: [
        {
          name: 'basin_outlet',
          measures: [{ ...highest, both_run: null, combined: null, interaction: null }],
        },
      ],
    }
    const told = {
      ...analysis(),
      crossed: [full, part],
      missing: [{ title: 'Town + dry', scenario_id: 'sc4' }],
    }
    start('/analyses/x1', { 'GET /analyses/x1': [200, told] })
    const table = await screen.findByRole('region', { name: 'Effects of Town + wet' })
    expect(within(table).getByRole('row', { name: /^Highest flow m/ })).toHaveTextContent(
      '100+20+20 %+30+30 %+65+65 %+15+15 %',
    )
    const both = screen.getByRole('region', { name: 'Effects of Town + wet in both states' })
    expect(both).toHaveTextContent('above 0 in 7 of 8, below in 1average +5 to +25 (95 %)')
    const three = screen.getByRole('region', { name: 'Effects of Town + dry' })
    expect(within(three).getAllByText('unknown')).toHaveLength(2)
    expect(screen.getByText('Town + dry has no finished run.')).toBeInTheDocument()
    expect(screen.getByText('Town + dry is not in this comparison:')).toBeInTheDocument()
  })

  it('says how steady an effect is, and why there is no test', async () => {
    const row = {
      place: 'basin_outlet',
      position: 1,
      unit: 'm3/s',
      pairs: 20,
      higher: 18,
      lower: 2,
      mean: 5,
      median: 4,
      interval: [3, 7],
      effect_size: 1.2,
      t_test_p: 0.00001,
      t_test_p_holm: 0.00002,
      wilcoxon_p: 0.02,
      wilcoxon_p_holm: 0.04,
      normality_p: 0.3,
      correlation: 0.5,
      correlation_limit: 0.44,
      refused: null,
      cautions: ['Pairs resemble each other'],
    }
    const none = {
      ...row,
      pairs: 3,
      interval: null,
      effect_size: null,
      t_test_p: null,
      t_test_p_holm: null,
      wilcoxon_p: null,
      wilcoxon_p_holm: null,
      normality_p: null,
      correlation: null,
      correlation_limit: null,
      refused: '3 pairs are too few',
      cautions: [],
    }
    const statistics = [
      { ...row, measure: 'annual_maximum' as const },
      { ...row, measure: 'annual_volume' as const, unit: 'm3', mean: 2e6, interval: [1e6, 3e6] },
      { ...none, measure: 'flood_peak' as const },
    ]
    start('/analyses/x1', { 'GET /analyses/x1': [200, { ...analysis(), statistics }] })
    const table = await screen.findByRole('region', { name: 'How steady the effect is' })
    const line = (name: RegExp) => within(table).getByRole('row', { name })
    expect(line(/^Highest flow of a year/)).toHaveTextContent(
      '18 higher, 2 lower+5+3 to +71.20.0401',
    )
    expect(line(/^Volume of a year/)).toHaveTextContent('+2+1 to +3')
    expect(line(/^Peak of a flood/)).toHaveTextContent(/–––2$/)
    expect(screen.getByText('3 pairs are too few.')).toBeInTheDocument()
    expect(screen.getByText(/for the 2 tests of this comparison/)).toBeInTheDocument()
    expect(screen.getByText(/does not say that an effect is real/)).toBeInTheDocument()
    expect(screen.getAllByText('below 0.001')).toHaveLength(4)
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

  it('names the weather when that is what was planned', async () => {
    const weather_checks = [{ name: 'weather_as_planned', passed: true, detail: 'As made.' }]
    const told = analysis()
    told.controlled = told.controlled.map((each) => ({ ...each, weather_checks }))
    const planned = experiment([null, null])
    planned.members[1] = { ...planned.members[1]!, land_cover: null, climate: CLIMATE }
    start('/analyses/x1', {
      'GET /analyses/x1': [200, told],
      'GET /experiments/e1': [200, planned],
    })
    expect(await screen.findByText(/nothing but the planned weather differs/)).toBeInTheDocument()
    expect(screen.getByText(/The tables of the weather are the planned ones/)).toBeInTheDocument()
  })

  it('warns when something else differs too', async () => {
    start('/analyses/x1', { 'GET /analyses/x1': [200, analysis(false)] })
    expect(await screen.findByText(/something else differs too/)).toBeInTheDocument()
    expect(screen.getByText(/cannot be ascribed to the land cover/)).toBeInTheDocument()
    expect(screen.getByText(/Also precip_file/)).toBeInTheDocument()
  })
})

const OBSERVED = {
  id: 'o1',
  title: 'Gauge at the bridge',
  place: 'bridge',
  role: 'independent',
  source: 'Water agency',
  independence: 'Only the outlet was used.',
  checked: false,
  time_label: 'start',
  first_day: '2001-10-01',
  last_day: '2003-09-30',
  file_id: 'f1',
  sha256: 'd'.repeat(64),
} as const
const against = (measured: number, calculated: number) => ({
  measured,
  calculated,
  percent: (100 * (calculated - measured)) / measured,
})
const FLOOD = {
  start: '2002-01-05T00:00:00',
  end: '2002-01-07T00:00:00',
  peak_m3s: against(25, 20),
  measured_peak_time: '2002-01-06T12:00:00',
  calculated_peak_time: '2002-01-06T15:00:00',
  late_hours: 3,
  volume_m3: against(100, 90),
  measured_above: true,
  calculated_above: false,
}
const VALIDATION: PlaceValidation[] = [
  { name: 'basin_outlet', subbasin: null, status: 'none', observations: [] },
  {
    name: 'bridge',
    subbasin: 3,
    status: 'independent',
    observations: [
      {
        observation: OBSERVED,
        problem: null,
        evaluation: {
          start: '2001-10-01T00:00:00',
          end: '2003-10-01T00:00:00',
          step_hours: 24,
          steps: 730,
          missing_percent: 0,
          scores: {
            nse: 0.71,
            log_nse: null,
            kge: 0.8,
            kge_correlation: 0.9,
            kge_variability: 0.95,
            kge_bias: 0.9,
            pbias_percent: -10,
            rmse_m3s: 1.2,
          },
          volume: against(100, 90),
          floods: {
            threshold_m3s: 21,
            windows: [FLOOD],
            cut_off: 2,
            measured: 4,
            found: 3,
            only_calculated: 1,
            peak_percent_median: -20,
            peak_percent_median_size: 22,
            late_hours_median: 3,
            late_hours_median_size: 3,
            volume_percent_median: -10,
            volume_percent_median_size: 12,
          },
          annual_maxima: { years: [], mean_m3s: null },
        },
      },
      {
        observation: { ...OBSERVED, id: 'o2', title: 'Old gauge', role: 'calibration' },
        problem: 'Only 3 time steps have both.',
        evaluation: null,
      },
    ],
  },
]

describe('measured flow', () => {
  it('is uploaded without its empty rows, with the role that the person chose', async () => {
    const user = userEvent.setup()
    const asked = vi.fn<(body: unknown) => Answer>(() => [
      422,
      { code: 'validation_failed', detail: 'So this is not independent data.', errors: [] },
    ])
    const { calls } = start('/experiments/e1', {
      'GET /projects/p1/boundary-files?limit=100': [200, { items: [], next: null }],
      'POST /projects/p1/boundary-files': [
        201,
        { id: 'f1', name: 'gauge', kind: 'discharge', first_time: WHEN, last_time: WHEN },
      ],
      'POST /experiments/e1/observations': asked,
    })
    await user.click(await screen.findByText('Add measured flow'))
    const csv = new File(['time,value\n2001-01-01,1\n2001-01-02,\n'], 'gauge.csv')
    await user.upload(screen.getByLabelText(/New file/), csv)
    expect(await screen.findByText(/1 rows? with a flow, and 1 without/)).toBeInTheDocument()
    await user.type(screen.getByLabelText('Name of this flow'), 'Gauge')
    await user.selectOptions(screen.getByLabelText(/Where was it measured/), 'bridge')
    await user.type(screen.getByLabelText(/Who measured it/), 'Agency')
    await user.click(screen.getByRole('radio', { name: /^Independent/ }))
    await user.type(screen.getByLabelText(/Why is it independent/), 'Not used.')
    // Vitest cannot send the file of a form, so what goes into the form is checked.
    const form = vi.spyOn(FormData.prototype, 'append').mockImplementation(() => {})
    // jsdom does not see the file that was chosen, so a click would find the form incomplete.
    fireEvent.submit(screen.getByRole('button', { name: 'Add this flow' }).closest('form')!)
    expect(await screen.findByText(/So this is not independent/)).toBeInTheDocument()
    const upload = form.mock.calls.find(([name]) => name === 'file')![1] as unknown as File
    expect(await upload.text()).toBe('time,value\n2001-01-01T00:00,1')
    form.mockRestore()
    expect(asked.mock.calls[0]![0]).toEqual({
      title: 'Gauge',
      file_id: 'f1',
      place: 'bridge',
      role: 'independent',
      independence: 'Not used.',
      source: 'Agency',
      time_label: 'start',
    })
    // A second try takes the file that is there already.
    await user.click(screen.getByRole('radio', { name: /^Calibration/ }))
    await user.click(screen.getByRole('button', { name: 'Add this flow' }))
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(2))
    expect(asked.mock.calls[1]![0]).not.toHaveProperty('independence')
    expect(calls.filter((key) => key === 'POST /projects/p1/boundary-files')).toHaveLength(1)
  })

  it('is listed with its role, and can be taken out', async () => {
    const user = userEvent.setup()
    const { calls } = start('/experiments/e1', {
      'GET /projects/p1/boundary-files?limit=100': [200, { items: [], next: null }],
      'GET /experiments/e1': [
        200,
        experiment([job('r0'), job('r1')], { observations: [OBSERVED] }),
      ],
      'DELETE /experiments/e1/observations/o1': [204, null],
    })
    expect(await screen.findByText('Gauge at the bridge')).toBeInTheDocument()
    expect(screen.getByText(/The role is what you say/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Take out Gauge at the bridge' }))
    await user.click(screen.getByRole('button', { name: 'Yes, take it out' }))
    await waitFor(() => expect(calls.includes('DELETE /experiments/e1/observations/o1')).toBe(true))
  })

  it('gives scores, and marks each place without it as not validated', async () => {
    start('/analyses/x1', { 'GET /analyses/x1': [200, { ...analysis(), validation: VALIDATION }] })
    const states = await screen.findByRole('table', { name: /What is known about the baseline/ })
    expect(
      within(states).getByRole('row', { name: /Outlet of the basin Not validated/ }),
    ).toBeVisible()
    expect(within(states).getByRole('row', { name: /bridge.*independent flow/ })).toBeVisible()
    const scores = screen.getByRole('table', { name: /The model against the measurements/ })
    for (const row of [
      /NSE\) 0.71/,
      /too 3 of 4/,
      /low flow unknown/,
      /error −20 % \(size 22 %\)/,
    ]) {
      expect(within(scores).getByRole('row', { name: row })).toBeInTheDocument()
    }
    expect(screen.getByText('Only 3 time steps have both.')).toBeInTheDocument()
    expect(screen.getByText(/The baseline here: Not validated/)).toBeInTheDocument()
  })
})
