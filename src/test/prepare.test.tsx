import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Computer, ModelRun } from '../data/api'
import {
  cellOf,
  classColours,
  mapOfColumn,
  paint,
  periodQuery,
  placeAt,
  readMapStep,
  tableText,
  typedValue,
  valueAt,
  valueText,
  type StepOption,
} from '../data/mapSteps'
import { fakeApi, open, type Answer } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'] }
const PATH = 'creek/maps.toml'
const PAGE = `/prepare?project=${encodeURIComponent(PATH)}`
const JOBS = `GET /jobs?type=map_step&mine=true&limit=100&config_path=${encodeURIComponent(PATH)}`

const base64 = (numbers: number[]) =>
  btoa(numbers.map((n) => String.fromCharCode(n & 255, n >> 8)).join(''))

const preview = (name: string, kind: string, width: number, numbers: number[], more = {}) => ({
  name,
  title: `Title of ${name}`,
  unit: '',
  log: false,
  kind,
  min: 0,
  max: 100,
  cells: numbers.length,
  ncols: width * 2,
  nrows: (numbers.length / width) * 2,
  cellsize: 30,
  xll: 1000,
  yll: 5000,
  block: 2,
  width,
  height: numbers.length / width,
  data: base64(numbers),
  ...more,
})

const option = (key: string, type: StepOption['type'], more: Partial<StepOption> = {}) => ({
  key,
  label: key,
  type,
  default: null,
  unit: '',
  help: '',
  min: null,
  max: null,
  required: false,
  choices: [],
  value: null,
  ...more,
})

const done = (maps: string[], more = {}) => ({
  at: '2026-12-28T10:00:00Z',
  seconds: 1,
  maps: Object.fromEntries(
    maps.map((m) => [m, { title: `Title of ${m}`, unit: '', log: false, file: `maps/${m}.asc` }]),
  ),
  files: maps.map((m) => `maps/${m}.asc`),
  facts: [['Longest path', '7 km']],
  notes: ['One cell was odd.'],
  info: {},
  ...more,
})

const step = (name: string, status: string, more = {}) => ({
  name,
  title: `Step ${name}`,
  about: `About ${name}`,
  optional: false,
  needs: [],
  status,
  why: '',
  options: [] as unknown[],
  done: null as unknown,
  ...more,
})

const ACC = step('flowacc', 'done', { done: done(['flowacc']) })
const OUTLET = step('outlet', 'todo', {
  options: [
    option('terrain.outlet', 'point', { label: 'Outlet' }),
    option('terrain.outlet_snap', 'whole', { label: 'Search distance', value: 5, default: 5 }),
  ],
})
const result = (name: string, steps: unknown[], previews: unknown[] = []) => ({
  format: 'rffm-map-step',
  schema: 1,
  step: name,
  project: { name: 'Mill creek', model: 'wetspa', crs: 'EPSG:32631', steps, files: ['dem30.asc'] },
  previews,
})

const job = (id: string, name: string, change: Partial<ModelRun> = {}): ModelRun => ({
  id,
  type: 'map_step',
  owner_id: ada.id,
  config_path: PATH,
  step: name,
  status: 'succeeded',
  attempts: 1,
  runner: 'Laptop',
  error: null,
  created_at: '2026-12-28T10:00:00Z',
  started_at: null,
  finished_at: null,
  ...change,
})

const laptop = (change: Partial<Computer> = {}): Computer => ({
  id: 'c1',
  name: 'Laptop',
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: new Date().toISOString(),
  features: ['inspection', 'map_steps'],
  projects: { projects: [], folders: [] },
  projects_at: new Date().toISOString(),
  ...change,
})

const api = (more: Parameters<typeof fakeApi>[0], computers = [laptop()]) =>
  fakeApi({
    'GET /me': [200, ada] as Answer,
    'GET /runners': [200, computers] as Answer,
    'GET /jobs?limit=50&offset=0&map_steps=false': [200, []] as Answer,
    ...more,
  })

afterEach(() => vi.unstubAllGlobals())

describe('a preview', () => {
  const read = (raw: unknown) => readMapStep(result('x', [], [raw])).previews[0]!

  it('gives the values and places of the map', () => {
    const map = read(preview('slope', 'values', 2, [0, 65534, 32767, 65535], { unit: '%' }))
    expect([0, 1].map((c) => valueAt(map, c, 0))).toEqual([0, 100])
    expect(valueText(map, valueAt(map, 0, 1))).toBe('50 %')
    expect(valueText(map, valueAt(map, 1, 1))).toBe('no data')
    expect(valueAt(map, 2, 0)).toBeNull()
    // Two rows of 60 m above y = 5000.
    expect(placeAt(map, 0, 0)).toEqual([1000, 5120])
    expect(placeAt(map, 1.5, 1.5)).toEqual([1090, 5030])
    expect(cellOf(map, [1090, 5030])).toEqual([1.5, 1.5])
    const colours = paint(map)
    expect([...colours.slice(0, 4)]).toEqual([0xcc, 0xe3, 0xfd, 255])
    expect([...colours.slice(4, 8)]).toEqual([0x0e, 0x3d, 0x7e, 255])
    expect(colours[15]).toBe(0)
  })

  it('never gives two areas that touch the same colour', () => {
    const width = 12
    const many = Array.from({ length: width * width }, (_, i) => (i * 7) % 60)
    const map = read(preview('watershed', 'classes', width, many))
    const colour = new Map(classColours(map).map((c) => [c.value, c.colour]))
    expect(colour.size).toBe(60)
    many.forEach((n, i) => {
      if ((i + 1) % width) expect(colour.get(n)).not.toBe(colour.get(many[i + 1]!))
      if (i + width < many.length) expect(colour.get(n)).not.toBe(colour.get(many[i + width]!))
    })
  })

  it('names the direction of the water', () => {
    const map = read(preview('flowdir', 'directions', 2, [1, 128, 64, 65535]))
    expect(valueText(map, 128)).toBe('128 (to the north-east)')
    expect(classColours(map)).toHaveLength(3)
  })

  it('is refused when it is damaged', () => {
    const good = preview('a', 'values', 2, [1, 2])
    expect(() => read({ ...good, data: 'AAA' })).toThrow(/damaged/i)
    expect(() => read({ ...good, data: base64([1]) })).toThrow(/damaged/i)
    expect(() => read({ ...good, width: 1e9 })).toThrow(/damaged/i)
    expect(() => readMapStep({ format: 'rffm-results', schema: 1 })).toThrow(/not the result/)
    expect(() => readMapStep({ ...result('x', []), schema: 2 })).toThrow(/newer version/)
  })

  it('turns typed text into options', () => {
    const typed = (type: StepOption['type'], text: string) => typedValue(option('a.b', type), text)
    expect(typed('number', ' 0.5 ')).toBe(0.5)
    expect(typed('point', '500915, 4500015.5')).toEqual([500915, 4500015.5])
    expect(typed('point', 'north')).toBeNull()
    expect(typed('text', ' ')).toBeNull()
    expect(typed('yesno', 'false')).toBe(false)
  })
})

describe('choosing a project', () => {
  it('starts a new one in a folder with maps', async () => {
    const post = vi.fn<(body: unknown) => Answer>(() => [
      201,
      job('j1', 'new', { status: 'queued' }),
    ])
    const projects = {
      projects: [
        { path: PATH, title: 'Mill creek', problem: null, done: 3, steps: 16 },
        { path: 'old/maps.toml', title: null, problem: 'crs is missing', done: 0, steps: 0 },
      ],
      folders: [{ path: 'valley', files: ['dem30.asc', 'rain.csv', 'soil.asc'] }],
    }
    api({ 'POST /jobs': post }, [laptop({ projects })])
    const router = open('/prepare')
    expect(await screen.findByRole('link', { name: 'Mill creek' })).toHaveAttribute('href', PAGE)
    expect(screen.getByText('3 of 16 steps done')).toBeInTheDocument()
    expect(screen.getByText(/crs is missing/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('radio', { name: /valley/ }))
    const elevation = screen.getByLabelText(/Elevation map/)
    expect(elevation).toHaveValue('dem30.asc')
    expect(within(elevation).queryByText('rain.csv')).not.toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Coordinate system/), 'EPSG:32631')
    await userEvent.click(screen.getByRole('button', { name: 'Make the project' }))
    await waitFor(() => expect(router.state.location.search).toContain('valley%2Fmaps.toml'))
    expect(post.mock.lastCall?.[0]).toEqual({
      type: 'map_step',
      config_path: 'valley/maps.toml',
      options: {
        step: 'new',
        set: {
          'project.name': 'valley',
          'project.crs': 'EPSG:32631',
          'inputs.elevation': 'dem30.asc',
        },
        maps: [],
      },
    })
  })

  it('says how to install the map tool', async () => {
    api({}, [laptop({ features: ['inspection'], projects: null })])
    open('/prepare')
    expect(await screen.findByText(/Laptop cannot make maps/)).toBeInTheDocument()
    // What the page is for is clear before anything is installed.
    expect(screen.getByRole('heading', { name: 'Basin data for every model' })).toBeInTheDocument()
    expect(screen.getByText(/the mean.txt of mean.f90/)).toBeInTheDocument()
  })

  it('asks to link a computer first', async () => {
    api({}, [])
    open('/prepare')
    expect(await screen.findByRole('link', { name: 'Set up a computer' })).toBeInTheDocument()
  })
})

describe('the steps of a project', () => {
  const flowacc = preview('flowacc', 'values', 2, [0, 100, 200, 65534], { log: true })

  it('runs the next step with the options that were changed, and shows its maps', async () => {
    let jobs = [job('j1', 'flowacc')]
    const post = vi.fn<(body: unknown) => Answer>(() => {
      jobs = [job('j2', 'outlet'), ...jobs]
      return [201, jobs[0]]
    })
    const after = {
      ...OUTLET,
      status: 'done',
      done: done(['mask', 'flowdir']),
    }
    api({
      [JOBS]: () => [200, jobs],
      'GET /jobs/j1/results': [200, result('flowacc', [ACC, OUTLET], [flowacc])],
      'GET /jobs/j2/results': [
        200,
        result(
          'outlet',
          [ACC, after],
          [preview('mask', 'classes', 2, [1, 1]), preview('flowdir', 'directions', 2, [1, 4])],
        ),
      ],
      'POST /jobs': post,
    })
    open(PAGE)
    // The first step that is not done is open, with the map to choose the outlet on.
    expect(await screen.findByRole('heading', { name: 'Step outlet' })).toBeInTheDocument()
    expect(
      await screen.findByRole('img', { name: /Title of flowacc.*Enter chooses/ }),
    ).toBeVisible()
    await userEvent.type(screen.getByLabelText(/^Outlet/), '1030 5010')
    expect(screen.getByText('Outlet: 1030, 5010')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Run this step' }))
    expect(post.mock.lastCall?.[0]).toEqual({
      type: 'map_step',
      config_path: PATH,
      options: { step: 'outlet', set: { 'terrain.outlet': [1030, 5010] }, maps: [] },
    })

    expect(await screen.findByText('7 km')).toBeInTheDocument()
    expect(screen.getByText('One cell was odd.')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /mask.asc/ })).toHaveAttribute('aria-pressed', 'true')
    await userEvent.click(screen.getByRole('button', { name: /flowdir.asc/ }))
    expect(screen.getByRole('img', { name: /Title of flowdir/ })).toBeVisible()
    expect(screen.getByText(/to the east/)).toBeInTheDocument()
  })

  it('reads a value with the arrow keys', async () => {
    api({
      [JOBS]: [200, [job('j1', 'flowacc')]],
      'GET /jobs/j1/results': [200, result('flowacc', [ACC, OUTLET], [flowacc])],
    })
    open(`${PAGE}&step=flowacc`)
    const map = await screen.findByRole('img', { name: /Title of flowacc/ })
    map.focus()
    await userEvent.keyboard('{ArrowRight}')
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('100 at x 1090, y 5030')
  })

  it('shows why a step failed, and what waits', async () => {
    const waits = step('streams', 'waiting', { why: 'First: Step outlet' })
    api({
      [JOBS]: [
        200,
        [job('j2', 'outlet', { status: 'failed', error: 'No river.' }), job('j1', 'flowacc')],
      ],
      'GET /jobs/j1/results': [200, result('flowacc', [ACC, OUTLET, waits], [flowacc])],
    })
    open(PAGE)
    expect(await screen.findByText(/No river\./)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Next: Step streams' }))
    expect(screen.getByRole('button', { name: 'Run this step' })).toBeDisabled()
    expect(screen.getByText('First: Step outlet')).toBeInTheDocument()
  })

  it('gets maps from the computer that were made in the terminal', async () => {
    const post = vi.fn<(body: unknown) => Answer>(() => [201, job('j9', 'look')])
    api({
      [JOBS]: [200, [job('j1', 'look')]],
      'GET /jobs/j1/results': [200, result('look', [ACC, OUTLET])],
      'POST /jobs': post,
    })
    open(`${PAGE}&step=flowacc`)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Get the map from my computer' }),
    )
    expect(post.mock.lastCall?.[0]).toMatchObject({ options: { step: 'look', maps: ['flowacc'] } })
  })

  const table = {
    name: 'averages',
    title: 'Average of each map per subbasin',
    file: 'maps/averages.csv',
    per_subbasin: true,
    columns: [
      { key: 'subbasin', label: 'Subbasin', unit: '' },
      { key: 'slope', label: 'Slope', unit: '%' },
    ],
    rows: [
      [1, 2.5],
      [2, 4.5],
      [3, null],
    ],
    total: 3,
  }
  const averages = step('averages', 'done', {
    group: 'WetSpa model',
    done: {
      ...done([]),
      maps: { watershed: { title: 'Subcatchments', unit: '', log: false, file: null } },
      tables: { averages: { title: table.title, file: table.file } },
    },
  })
  const sheds = preview('watershed', 'classes', 2, [1, 2, 3, 65535], { max: 3 })

  it('shows averages per sub-basin as a table and as a map', async () => {
    api({
      [JOBS]: [200, [job('j1', 'averages')]],
      'GET /jobs/j1/results': [
        200,
        { ...result('averages', [averages], [sheds]), tables: [table] },
      ],
    })
    open(PAGE)
    const region = await screen.findByRole('region', { name: /^Table: Average/ })
    expect(within(region).getByRole('cell', { name: '4.5' })).toBeInTheDocument()
    expect(screen.getByText('WetSpa model')).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText('Colour the sub-basins by'), 'Slope')
    expect(screen.getByRole('img', { name: /Map: Slope/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Download averages.csv' })).toBeInTheDocument()

    const read = readMapStep({ ...result('averages', [], [sheds]), tables: [table] })
    const map = mapOfColumn(read.previews[0]!, read.tables[0]!, 1)
    expect([0, 1].map((c) => valueAt(map, c, 0))).toEqual([2.5, 4.5])
    expect([0, 1].map((c) => valueAt(map, c, 1))).toEqual([null, null])
    expect(tableText(read.tables[0]!)).toBe('subbasin,slope\n1,2.5\n2,4.5\n3,\n')
    expect(() => readMapStep({ ...result('x', []), tables: [{}] })).toThrow(/damaged/i)
    for (const wrong of [{ columns: [null] }, { rows: [[1, {}]] }]) {
      const tables = [{ ...table, ...wrong }]
      expect(() => readMapStep({ ...result('x', []), tables })).toThrow(/damaged/i)
    }
  })

  it('writes a table that a spreadsheet reads as plain cells', () => {
    const rows = [['=1+1', '-2.5', -3, 'a\rb', 'a,b', null]]
    const columns = [...'abcdef'].map((key) => ({ key, label: key, unit: '' }))
    const text = tableText({ ...table, columns, rows })
    expect(text).toBe('a,b,c,d,e,f\n\'=1+1,-2.5,-3,"a\rb","a,b",\n')
  })

  it('asks the computer for tables that were made in the terminal', async () => {
    const post = vi.fn<(body: unknown) => Answer>(() => [201, job('j2', 'look')])
    api({
      [JOBS]: [200, [job('j1', 'look')]],
      'GET /jobs/j1/results': [200, result('look', [averages])],
      'POST /jobs': post,
    })
    open(PAGE)
    await userEvent.click(
      await screen.findByRole('button', { name: 'Get the tables from my computer' }),
    )
    expect(post.mock.lastCall?.[0]).toMatchObject({
      options: { step: 'look', maps: ['averages', 'watershed'] },
    })
  })

  it('shows which days the data cover, and fills them in', async () => {
    const dates = ['forcing.start', 'forcing.end'].map((key) => option(key, 'date'))
    const files = {
      'forcing.precipitation.series': 'p.csv',
      'forcing.pet.series': 'e.csv',
      'forcing.discharge.0.series': 'q.csv',
    }
    const forcing = step('forcing', 'todo', {
      options: [
        ...dates,
        ...Object.entries(files).map(([key, value]) => option(key, 'file', { value })),
      ],
    })
    const file = result('look', [forcing])
    const project = {
      ...file.project,
      files: ['p.csv', 'e.csv', 'q.csv', 'late.csv'],
      series: {
        'p.csv': ['1995-10-01', '2006-09-30'],
        'e.csv': ['1995-10-01', '2006-09-30'],
        'q.csv': ['1995-10-03', '2006-09-30'],
        'late.csv': ['2000-01-01', '2010-12-31'],
      },
    }
    const post = vi.fn<(body: unknown) => Answer>(() => [201, job('j2', 'forcing')])
    api({
      [JOBS]: [200, [job('j1', 'look')]],
      'GET /jobs/j1/results': [200, { ...file, project }],
      'POST /jobs': post,
    })
    open(PAGE)
    const top = await screen.findByRole('region', { name: 'Available data' })
    expect(top).toHaveTextContent('Weather, available data1 Oct 1995 to 30 Sept 2006')
    expect(top).toHaveTextContent('Measured flow, available data3 Oct 1995 to 30 Sept 2006')

    // Another file that is chosen here counts at once.
    await userEvent.selectOptions(screen.getByLabelText('forcing.pet.series'), 'late.csv')
    await userEvent.click(screen.getByRole('button', { name: 'Use 1 Jan 2000 to 30 Sept 2006' }))
    await userEvent.click(screen.getByRole('button', { name: 'Run this step' }))
    expect(post.mock.lastCall?.[0]).toMatchObject({
      options: { set: { 'forcing.start': '2000-01-01', 'forcing.end': '2006-09-30' } },
    })
    const wrong = { ...file, project: { ...project, series: { 'p.csv': ['1995-10-01'] } } }
    expect(() => readMapStep(wrong)).toThrow(/damaged/i)
  })

  it('shows between which days the calibration and validation can lie', async () => {
    const forcing = step('forcing', 'done', {
      options: [
        option('forcing.start', 'date', { value: '1995-10-01' }),
        option('forcing.end', 'date', { value: '2006-09-30' }),
        option('forcing.discharge.0.series', 'file', { value: 'q.csv' }),
      ],
      done: done([]),
    })
    const periods = step('basin_data', 'todo', {
      options: [option('periods.calibration_start', 'date')],
    })
    const file = result('look', [forcing, periods])
    const project = { ...file.project, series: { 'q.csv': ['1995-10-03', '2007-01-31'] } }
    api({
      [JOBS]: [200, [job('j1', 'look')]],
      'GET /jobs/j1/results': [200, { ...file, project }],
    })
    open(PAGE)
    expect(
      await screen.findByText('Choose both periods between 3 Oct 1995 and 30 Sept 2006.'),
    ).toBeInTheDocument()
  })

  it('hands the periods of the project to the calibration', async () => {
    const periods = {
      calibration: ['2001-01-01', '2004-12-31'],
      validation: ['2005-01-01', '2008-12-31'],
    }
    const steps = [
      step('basin_data', 'done', { done: done([], { info: { periods } }) }),
      step('package', 'done', { done: done([], { info: { config: 'run/wetspa.json' } }) }),
    ]
    api({
      [JOBS]: [200, [job('j1', 'package')]],
      'GET /jobs/j1/results': [200, result('package', steps)],
    })
    open(PAGE)
    const link = await screen.findByRole('link', { name: 'Set up a calibration' })
    expect(link.getAttribute('href')).toContain(
      '&periods=2001-01-01,2004-12-31,2005-01-01,2008-12-31',
    )
    expect(periodQuery({ calibration: periods.calibration })).toBe('')
  })

  it('goes on to the calibration and the runs when the model is ready', async () => {
    const ready = step('package', 'done', {
      done: done([], { info: { config: 'run/wetspa.json' } }),
    })
    api({
      [JOBS]: [200, [job('j1', 'package')]],
      'GET /jobs/j1/results': [200, result('package', [ready])],
    })
    open(PAGE)
    const settings = '?settings=creek%2Frun%2Fwetspa.json'
    expect(await screen.findByRole('link', { name: 'Set up a calibration' })).toHaveAttribute(
      'href',
      `/runs/new-calibration${settings}`,
    )
    expect(screen.getByRole('link', { name: 'Run the model' })).toHaveAttribute(
      'href',
      `/runs${settings}`,
    )
  })

  it('asks the computer when nothing is known yet', async () => {
    const post = vi.fn<(body: unknown) => Answer>(() => [
      201,
      job('j1', 'look', { status: 'queued' }),
    ])
    api({ [JOBS]: [200, []], 'POST /jobs': post })
    open(PAGE)
    await userEvent.click(await screen.findByRole('button', { name: /Read the project/ }))
    expect(post).toHaveBeenCalled()
  })
})
