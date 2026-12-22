import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ModelRunDetail } from '../data/api'
import { DEFAULT_OPTIONS, readCalibration } from '../data/calibration'
import { POLL_MS } from '../data/usePolling'
import { bundle } from './bundle'
import { fakeApi, open } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'] }
const laptop = { id: 'c1', name: 'Laptop', created_at: '2026-12-21T10:00:00Z', last_seen_at: null }

const job = (change: Partial<ModelRunDetail> = {}): ModelRunDetail => ({
  id: 'cal-1',
  type: 'calibrate_basin',
  owner_id: ada.id,
  config_path: 'basins/oder/config.json',
  status: 'running',
  attempts: 1,
  runner: 'Laptop',
  error: null,
  created_at: '2026-12-22T08:00:00Z',
  started_at: '2026-12-22T08:00:05Z',
  finished_at: null,
  log: [],
  options: DEFAULT_OPTIONS,
  progress: null,
  ...change,
})

const measures = (am: number | null) => ({
  am,
  nse: 0.6,
  nse_high: 0.5,
  log_nse: null,
  kge: 0.7,
  pbias: -4.2,
})

/** As written by `rffm-wetspa bundle-calibration`, with the folder that the runner adds. */
const calibration = () => ({
  format: 'rffm-calibration',
  schema: 1,
  folder: 'basins/oder/calibrations/2026-12-22-cal-1' as string | undefined,
  periods: {
    calibration: ['2002-01-09T00:00', '2003-02-12T00:00'],
    validation: ['2003-02-13T00:00', '2003-08-31T00:00'] as string[] | null,
  },
  parameters: [
    { name: 'k_run', lower: 1, upper: 25, reference: 2.5, calibrated: 3.14159 as number | null },
    { name: 'kg', lower: 0.0001, upper: 0.2, reference: 0.012, calibrated: 0.16 as number | null },
  ],
  runs: [
    {
      name: 'reference',
      model: 'semi',
      calibration: measures(0.41),
      validation: measures(0.39) as object | null,
    },
    { name: 'calibrated', model: 'semi', calibration: measures(0.81), validation: measures(0.66) },
  ],
  sensitivity: {
    parameters: [
      { name: 'k_run', rank: 2, mu_star: { am: 0.02 } },
      { name: 'kg', rank: 1, mu_star: { am: 0.3 } },
    ],
  },
  results: bundle(),
})

const start = (answer: (body: unknown) => void) =>
  fakeApi({
    'GET /me': [200, ada],
    'GET /runners': [200, [laptop]],
    'GET /jobs?limit=50&offset=0': [200, [job()]],
    'POST /jobs': (body) => {
      answer(body)
      return [201, job({ status: 'queued' })]
    },
    'GET /jobs/cal-1': [200, job({ status: 'queued' })],
  })

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('starting a calibration', () => {
  it('sends the choices, and the defaults for the rest', async () => {
    const sent = vi.fn()
    start(sent)
    const router = open('/runs?settings=basins/oder/config.json')
    expect(await screen.findByText(/Calibration · /)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: 'Calibration' }))
    expect(screen.getByText(/can take hours/)).toBeInTheDocument()
    await userEvent.selectOptions(screen.getByLabelText(/Objective/), 'am')
    await userEvent.clear(screen.getByLabelText(/Number of model runs/))
    await userEvent.type(screen.getByLabelText(/Number of model runs/), '50')
    await userEvent.type(screen.getByLabelText(/Ending of the validation tables/), '_2')
    await userEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(await screen.findByText('Waiting')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe('/runs/cal-1')
    expect(sent).toHaveBeenCalledWith({
      type: 'calibrate_basin',
      config_path: 'basins/oder/config.json',
      options: { ...DEFAULT_OPTIONS, objective: 'am', budget: 50, validation_suffix: '_2' },
    })
  })

  it('offers a sensitivity analysis without calibration', async () => {
    const sent = vi.fn()
    start(sent)
    open('/runs?settings=basin/config.json')
    await userEvent.click(await screen.findByRole('radio', { name: 'Calibration' }))
    await userEvent.click(screen.getByLabelText('Sensitivity analysis only'))
    expect(screen.queryByLabelText(/Number of model runs/)).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Start' }))
    expect(await screen.findByText('Waiting')).toBeInTheDocument()
    expect(sent.mock.calls[0]?.[0]).toMatchObject({ options: { budget: 0 } })
  })

  it('offers GML only with an objective it can use', async () => {
    start(() => {})
    open('/runs')
    await userEvent.click(await screen.findByRole('radio', { name: 'Calibration' }))
    const method = screen.getByLabelText('Method')
    await userEvent.selectOptions(method, 'gml')
    expect(screen.getByLabelText(/Number of model runs/)).toHaveAttribute('min', '10')
    await userEvent.selectOptions(screen.getByLabelText(/Objective/), 'am')
    expect(method).toHaveValue('dds')
    expect(within(method).queryByRole('option', { name: /GML/ })).not.toBeInTheDocument()
  })
})

describe('a running calibration', () => {
  it('shows the step, the progress and the best run so far', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let current = job()
    fakeApi({ 'GET /me': [200, ada], 'GET /jobs/cal-1': () => [200, current] })
    open('/runs/cal-1')
    expect(await screen.findByText(/getting ready/)).toBeInTheDocument()

    const step = { model: 'semi', objective_value: null, am: null } as const
    current = job({ progress: { ...step, step: 'sensitivity', done: 7, total: 70 } })
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    const name = 'Step 2 of 4: Sensitivity analysis'
    expect(await screen.findByRole('heading', { name })).toBeInTheDocument()
    expect(screen.getByRole('progressbar', { name })).toHaveAttribute('value', '7')
    expect(screen.queryByText(/best run so far/)).not.toBeInTheDocument()

    const best = { objective_value: 0.31, am: 0.72, done: 40, total: 307 }
    current = job({ progress: { ...step, ...best, step: 'calibration' } })
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    expect(await screen.findByText('0.72')).toBeInTheDocument()
    expect(screen.getByText('very good')).toBeInTheDocument()
    expect(screen.getByText(/0\.690 \(1 is perfect\)/)).toBeInTheDocument()
  })

  it('counts two steps for a sensitivity analysis only', async () => {
    const progress = { step: 'reference', model: null, done: 0, total: 1 } as const
    const options = { ...DEFAULT_OPTIONS, budget: 0 }
    const run = job({ options, progress: { ...progress, objective_value: null, am: null } })
    fakeApi({ 'GET /me': [200, ada], 'GET /jobs/cal-1': [200, run] })
    open('/runs/cal-1')
    expect(await screen.findByRole('heading', { name: /^Step 1 of 2/ })).toBeInTheDocument()
  })
})

describe('a finished calibration', () => {
  const show = (result: unknown) => {
    fakeApi({
      'GET /me': [200, ada],
      'GET /jobs/cal-1': [200, job({ status: 'succeeded' })],
      'GET /jobs/cal-1/results': [200, result],
    })
    open('/runs/cal-1')
  }

  it('shows AM first, then the hydrograph, parameters, sensitivity and other measures', async () => {
    show(calibration())
    const am = await screen.findByRole('region', { name: /^AM/ })
    expect(am).toHaveTextContent(/Calibration period0.81very goodBefore the calibration: 0.41/)
    expect(am).toHaveTextContent(/Validation period0.66goodBefore the calibration: 0.39/)
    const headings = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent)
    expect(headings).toEqual([
      'Aggregated measure (AM)',
      'Hydrograph',
      'Parameters',
      'Sensitivity',
      'Other measures',
    ])
    expect(screen.getByRole('row', { name: /k_run.* 2\.5 3\.14 1 – 25/ })).toBeInTheDocument()
    const ranking = screen.getAllByRole('listitem').filter((li) => li.closest('.ranking'))
    expect(ranking.map((li) => li.querySelector('code')?.textContent)).toEqual(['kg', 'k_run'])

    const path = 'basins/oder/calibrations/2026-12-22-cal-1/calibrated.json'
    expect(screen.getByText(path)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Start a model run with it' })).toHaveAttribute(
      'href',
      `/runs?settings=${encodeURIComponent(path)}`,
    )
    expect(screen.queryByRole('link', { name: 'Open the results' })).not.toBeInTheDocument()
  })

  it('shows a sensitivity analysis without calibration', async () => {
    const data = calibration()
    data.runs = data.runs.slice(0, 1).map((run) => ({ ...run, validation: null }))
    data.periods.validation = null
    data.parameters.forEach((p) => (p.calibrated = null))
    show(data)
    const am = await screen.findByRole('region', { name: /^AM/ })
    expect(am).toHaveTextContent('0.41')
    expect(am).not.toHaveTextContent('Before the calibration')
    expect(screen.queryByText('Validation period')).not.toBeInTheDocument()
    expect(screen.queryByRole('columnheader', { name: 'After' })).not.toBeInTheDocument()
    expect(screen.queryByText(/calibrated settings file/)).not.toBeInTheDocument()
  })

  it('says what is wrong with a damaged result', async () => {
    show({ ...calibration(), parameters: 'x' })
    expect(await screen.findByRole('alert')).toHaveTextContent('“parameters” is missing')
    expect(() => readCalibration({ ...calibration(), schema: 2 })).toThrow('version 2')
    expect(() => readCalibration(bundle())).toThrow('not the result of a calibration')
  })

  it('explains in the explorer where the result of a calibration is shown', async () => {
    fakeApi({ 'GET /me': [200, ada], 'GET /jobs/cal-1/results': [200, calibration()] })
    open('/explorer?run=cal-1')
    expect(await screen.findByText(/This is the result of a calibration/)).toBeInTheDocument()
  })
})
