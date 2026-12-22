import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ModelRunDetail } from '../data/api'
import { perYear, readInspection } from '../data/inspection'
import { POLL_MS } from '../data/usePolling'
import { fakeApi, open, type Answer } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'] }
const computer = (seen: string | null) => ({
  id: 'c1',
  name: 'Laptop',
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: seen,
})
const CHECKS = 'GET /jobs?type=inspection&mine=true&limit=100'

const check = (change: Partial<ModelRunDetail> = {}): ModelRunDetail => ({
  id: 'check-1',
  type: 'inspection',
  owner_id: ada.id,
  config_path: 'oder/config.json',
  status: 'succeeded',
  attempts: 1,
  runner: 'Laptop',
  error: null,
  created_at: '2026-12-22T10:00:00Z',
  started_at: '2026-12-22T10:00:01Z',
  finished_at: '2026-12-22T10:00:02Z',
  needs_newer_runner: false,
  log: [],
  options: { validation_suffix: null },
  progress: null,
  ...change,
})

const JUMP = {
  severity: 'warning',
  code: 'flow_jump',
  message: 'Measured flow from 2010 on is on average 2.1 times as high.',
  table: 'flow',
  station: null,
  start: '2002-03-01T00:00',
  end: '2002-04-30T00:00',
}
const COPY = {
  severity: 'error',
  code: 'same_series',
  message: 'The rainfall table has exactly the same values as the evaporation table in 2010.',
  table: 'precipitation',
  station: 1,
  start: null,
  end: null,
}
const MONTHLY = {
  months: ['2001-12', '2002-01', '2002-02', '2002-03'],
  precipitation_mm: [30, 40, 50, null],
  evaporation_mm: [10, 20, 30, 40],
  flow_m3s: [1, 2, 3, 4],
}

const file = (change: object = {}) => ({
  format: 'rffm-inspection',
  schema: 1,
  created: '2026-12-22T10:00:02Z',
  generator: 'rffm-wetspa 2.0.0',
  basin: {
    name: 'Oder',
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
  ...change,
})

const answers = (more: Parameters<typeof fakeApi>[0] = {}) => ({
  'GET /me': [200, ada] as Answer,
  'GET /runners': [200, [computer(new Date().toISOString())]] as Answer,
  [CHECKS]: [200, [check()]] as Answer,
  'GET /jobs/check-1/results': [200, file()] as Answer,
  ...more,
})

const PAGE = '/runs/new-calibration'
const summary = () => screen.getByRole('complementary', { name: 'Your calibration' })

// This jsdom has no localStorage of its own.
beforeEach(() => {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('basin and model', () => {
  it('chooses nothing for the modeler, and keeps the choices through a reload', async () => {
    fakeApi(answers())
    open(PAGE)
    const basin = await screen.findByRole('radio', { name: /oder.*7 rain stations.*1,250 km²/ })
    expect(screen.getByText('Laptop is connected.')).toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    for (const radio of radios) expect(radio).not.toBeChecked()
    expect(within(summary()).getAllByText('Not chosen')).toHaveLength(3)

    await userEvent.click(basin)
    await userEvent.click(screen.getByRole('radio', { name: /checked in the full grid/ }))
    expect(within(summary()).queryByText('Not chosen')).not.toBeInTheDocument()

    document.body.innerHTML = ''
    open(PAGE)
    expect(await screen.findByRole('radio', { name: /oder/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /checked in the full grid/ })).toBeChecked()
  })

  it('can be used with the keyboard only', async () => {
    fakeApi(answers())
    open(PAGE)
    const basin = await screen.findByRole('radio', { name: /oder/ })
    basin.focus()
    await userEvent.keyboard(' ')
    expect(basin).toBeChecked()
    screen.getByRole('button', { name: 'Next: Input data' }).focus()
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Input data of oder' })).toBeInTheDocument()
  })

  it('says when no computer is linked, or when it is switched off', async () => {
    fakeApi(answers({ 'GET /runners': [200, []] }))
    open(PAGE)
    expect(await screen.findByRole('link', { name: 'Link a computer' })).toBeInTheDocument()

    document.body.innerHTML = ''
    fakeApi(answers({ 'GET /runners': [200, [computer('2026-12-01T10:00:00Z')]] }))
    open(PAGE)
    expect(await screen.findByText('Your computer is not connected.')).toBeInTheDocument()
  })

  it('adds a basin by checking its input data', async () => {
    let checks: ModelRunDetail[] = []
    fakeApi(
      answers({
        [CHECKS]: () => [200, checks],
        'POST /jobs': (body) => {
          expect(body).toEqual({
            type: 'inspection',
            config_path: 'oder/config.json',
            options: { validation_suffix: '_2' },
          })
          checks = [check({ status: 'queued' })]
          return [201, checks[0]]
        },
      }),
    )
    open(PAGE)
    expect(await screen.findByText(/No basin was checked yet/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Its settings file/), ' oder/config.json')
    await userEvent.type(screen.getByLabelText(/second set of tables/), '_2')
    await userEvent.click(screen.getByRole('button', { name: 'Add and check the input data' }))
    expect(await screen.findByRole('radio', { name: /oder.*are being checked/ })).toBeChecked()
  })
})

describe('input data', () => {
  const openData = async (more: Parameters<typeof fakeApi>[0]) => {
    localStorage.setItem('rffm.calibration.a', JSON.stringify({ path: 'oder/config.json' }))
    const calls = fakeApi(answers(more))
    open(`${PAGE}?step=data`)
    await screen.findByRole('heading', { name: 'Input data of oder' })
    return calls
  }

  it('asks for a basin first', async () => {
    fakeApi(answers())
    open(`${PAGE}?step=data`)
    expect(await screen.findByText(/Choose a basin first/)).toBeInTheDocument()
  })

  it('blocks on an error and wants a tick for each warning, until the data change', async () => {
    let fingerprint = 'f1'
    let findings = [COPY, JUMP]
    let checks = [check()]
    const result = (): Answer => [200, file({ findings, fingerprint })]
    await openData({
      [CHECKS]: () => [200, checks],
      'GET /jobs/check-1': [200, check()],
      'GET /jobs/check-1/results': result,
      'GET /jobs/check-2/results': result,
      'POST /jobs': () => {
        findings = [JUMP]
        fingerprint = 'f2'
        checks = [check({ id: 'check-2' }), ...checks]
        return [201, checks[0]]
      },
    })
    expect(await screen.findByText('Must be fixed')).toBeInTheDocument()
    expect(screen.getByText(COPY.message)).toBeInTheDocument()
    expect(within(summary()).getByText('1 problem to fix')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: /I know this/ }))
    expect(screen.getByRole('checkbox')).toBeChecked()

    await userEvent.click(screen.getByRole('button', { name: 'Check again' }))
    expect(await within(summary()).findByText('1 warning to read')).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    await userEvent.click(screen.getByRole('checkbox'))
    expect(within(summary()).getByText('Checked')).toBeInTheDocument()
  })

  it('says why a check waits, and shows the result when it is there', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let latest = check({ status: 'queued' })
    await openData({ [CHECKS]: () => [200, [latest]] })
    expect(screen.getByText(/The check waits. It starts when/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check again' })).toBeDisabled()

    latest = check({ status: 'queued', needs_newer_runner: true })
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    expect(screen.getByText(/waits for a newer runner/)).toBeInTheDocument()

    latest = check()
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    expect(await screen.findByText(/No problems/)).toBeInTheDocument()
  })

  it('says why a check did not work', async () => {
    await openData({
      [CHECKS]: [200, [check({ status: 'failed', error: 'The configuration was not found.' })]],
    })
    expect(screen.getByText(/The configuration was not found/)).toBeInTheDocument()
    expect(within(summary()).getByText('The check did not work')).toBeInTheDocument()
  })

  it('explains how to share monthly values, and draws them when they are there', async () => {
    await openData({})
    expect(await screen.findByText('share_monthly_values = true')).toBeInTheDocument()
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()

    document.body.innerHTML = ''
    await openData({
      'GET /jobs/check-1/results': [200, file({ monthly: MONTHLY, findings: [JUMP] })],
    })
    expect(await screen.findByRole('img', { name: /Measured flow.*highest month 4/ })).toBeVisible()
    expect(document.querySelectorAll('.monthly .shade')).toHaveLength(1)
    const slider = screen.getByRole('slider', { name: 'Month' })
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('Rainfall 30 mm'))
    await userEvent.click(screen.getByText('Show the numbers per year'))
    expect(screen.getByRole('row', { name: /2001 \(1 months?\) 30 10 1.00/ })).toBeInTheDocument()
    expect(
      screen.getByRole('row', { name: /2002 \(3 months\) Not complete 90 3.00/ }),
    ).toBeInTheDocument()
  })
})

describe('the file of a check', () => {
  it('is refused when it is something else or damaged', () => {
    for (const wrong of [
      null,
      { format: 'rffm-results' },
      file({ schema: 2 }),
      file({ findings: [{ severity: 'error' }] }),
      file({ monthly: { ...MONTHLY, flow_m3s: [1] } }),
      file({ fingerprint: undefined }),
    ]) {
      expect(() => readInspection(wrong)).toThrow()
    }
  })

  it('may come from tables that could not be read', () => {
    const { basin } = file()
    const data = readInspection(file({ basin: { ...basin, start: null, end: null, grid: null } }))
    expect(data).toMatchObject({ start: null, cells: null, areaKm2: null })
  })

  it('leaves out a variable that is given as grids', () => {
    const data = readInspection(file({ monthly: { ...MONTHLY, precipitation_mm: null } }))
    expect(data.monthly && perYear(data.monthly)[0]?.precipitation).toBeNull()
  })
})
