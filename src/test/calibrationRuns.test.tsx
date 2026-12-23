import { act, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { CalibrationProgress, CalibrationOptions, ModelRunDetail } from '../data/api'
import { readCalibration } from '../data/calibration'
import { validationVerdict } from '../data/scores'
import { secondsLeft } from '../data/search'
import { POLL_MS } from '../data/usePolling'
import { bundle } from './bundle'
import { fakeApi, open } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'] }
/** As sent by the first version of the website, without periods and ranges. */
const DEFAULT_OPTIONS = {
  budget: 300,
  objective: 'nse',
  method: 'dds',
  trajectories: 10,
  warmup_days: 365,
  validation_suffix: null,
  distributed: false,
}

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

afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('a running calibration', () => {
  it('shows the settings that were chosen for it', async () => {
    const options = {
      ...DEFAULT_OPTIONS,
      calibration: { start: '2001-01-01', end: '2006-12-31' },
      params: ['kg'],
      ranges: { kg: { lower: 0.001, upper: 0.1 } },
      seed: 7,
    }
    fakeApi({ 'GET /me': [200, ada], 'GET /jobs/cal-1': [200, job({ options })] })
    open('/runs/cal-1')
    expect(await screen.findByText('1 Jan 2001 to 31 Dec 2006')).toBeInTheDocument()
    expect(screen.getByText('Validation period').nextSibling).toHaveTextContent('None')
    expect(screen.getByText('kg: 0.001 to 0.1')).toBeInTheDocument()
  })

  it('shows the step, the progress and the best run so far', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let current = job()
    fakeApi({ 'GET /me': [200, ada], 'GET /jobs/cal-1': () => [200, current] })
    open('/runs/cal-1')
    expect(await screen.findByText(/getting ready/)).toBeInTheDocument()

    const step = { model: 'semi', objective_value: null, am: null } as const
    current = job({ progress: { ...step, step: 'sensitivity', done: 7, total: 70 } })
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    expect(await screen.findByRole('heading', { name: 'Step 2 of 4: Sensitivity' })).toBeVisible()
    expect(screen.getByRole('progressbar', { name: 'Sensitivity' })).toHaveAttribute('value', '7')
    expect(screen.getByRole('progressbar', { name: 'Search' })).toHaveAttribute('value', '0')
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

describe('the live page', () => {
  const searching = (change: Partial<CalibrationProgress> = {}) => ({
    step: 'calibration' as const,
    model: 'semi' as const,
    done: 4,
    total: 307,
    objective_value: 0.3,
    am: 0.7,
    ...change,
  })
  const live = (change: Partial<ModelRunDetail>, runners: unknown[] = []) => {
    fakeApi({
      'GET /me': [200, ada],
      'GET /runners': [200, runners],
      'GET /jobs/cal-1': [200, job(change)],
    })
    open('/runs/cal-1')
  }
  const scores: ModelRunDetail['scores'] = [
    [0.6, 0.4],
    [null, null],
    [0.3, 0.7],
    [0.5, 0.5],
  ]

  it('draws every run of the search and names the best one', async () => {
    live({ progress: searching(), scores })
    expect(await screen.findByText('Best: run 3, 0.3')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /from 1 to 4\. The best is run 3/ })).toBeVisible()
    expect(screen.getByText(/1 run gave no result/)).toBeInTheDocument()
  })

  it('leaves out the scores that do not compare with the later ones', async () => {
    live({ progress: searching({ scores_from: 3 }), scores })
    expect(await screen.findByText('Best: run 4, 0.5')).toBeInTheDocument()
    expect(screen.getByText(/The first 3 runs are not drawn/)).toBeInTheDocument()
  })

  it('marks a best value at the end of its range', async () => {
    const ranges = { kg: { lower: 0.001, upper: 0.1 }, k_run: { lower: 1, upper: 25 } }
    live({
      options: { ...DEFAULT_OPTIONS, params: ['kg', 'k_run'], ranges },
      progress: searching({ best_parameters: { kg: 0.0999, k_run: 5 } }),
    })
    const mark = await screen.findByText('At the highest value that you allowed')
    expect(mark.closest('li')).toHaveTextContent('kg')
    expect(screen.getAllByText(/value that you allowed/)).toHaveLength(1)
  })

  it('shows the measured flow and the sensitivity when they are there', async () => {
    live({
      progress: searching({
        sensitivity: [
          { name: 'k_run', am: 0.02 },
          { name: 'kg', am: 0.3 },
        ],
        monthly: {
          months: ['2002-01', '2002-02'],
          observed_m3s: [3, null],
          simulated_m3s: [2, 4],
        },
      }),
    })
    expect(await screen.findByText('Simulated, best run')).toBeInTheDocument()
    const heading = screen.getByRole('heading', { name: 'Which parameters matter most?' })
    expect(heading.parentElement?.querySelector('li')).toHaveTextContent('kg')
  })

  it('says that the computer is not connected while the calibration waits', async () => {
    live({ status: 'queued', attempts: 0, runner: null, started_at: null }, [
      { id: 'c1', name: 'Laptop', created_at: '2026-12-21T10:00:00Z', last_seen_at: null },
    ])
    expect(await screen.findByText(/Your computer is not connected/)).toBeInTheDocument()
  })

  it('says that the connection was lost', async () => {
    live({ status: 'queued', attempts: 1, progress: searching(), scores }, [
      {
        id: 'c1',
        name: 'Laptop',
        created_at: '2026-12-21T10:00:00Z',
        last_seen_at: '2026-12-22T08:30:00Z',
      },
    ])
    expect(await screen.findByText(/connection with your computer was lost/)).toBeInTheDocument()
  })

  it.each(['failed', 'cancelled'] as const)('keeps the charts of a %s one', async (status) => {
    const error = status === 'failed' ? 'The model stopped.' : null
    live({ status, error, progress: searching(), scores, finished_at: '2026-12-22T09:30:05Z' })
    expect(await screen.findByRole('heading', { name: 'How far it came' })).toBeInTheDocument()
    expect(screen.getByText('Best: run 3, 0.3')).toBeInTheDocument()
    expect(screen.queryByText('Time left, about')).not.toBeInTheDocument()
    if (error) {
      expect(screen.getByText(error)).toBeInTheDocument()
      expect(screen.getByText(/It stopped at step 3 of 4, “Search”, after/)).toBeInTheDocument()
    }
    expect(screen.getByRole('link', { name: 'Set up another calibration' })).toHaveAttribute(
      'href',
      '/runs/new-calibration?settings=basins%2Foder%2Fconfig.json',
    )
  })

  it('stops the search and keeps the best values, after a question', async () => {
    let current = job({ progress: searching(), scores, can_stop: true })
    const calls = fakeApi({
      'GET /me': [200, ada],
      'GET /jobs/cal-1': () => [200, current],
      'POST /jobs/cal-1/stop': () => {
        current = { ...current, can_stop: false, stop_requested: true }
        return [200, current]
      },
    })
    open('/runs/cal-1')
    const button = { name: 'Stop and keep the best values' }
    await userEvent.click(await screen.findByRole('button', button))
    // NSE: the best run again, six for the statistics, and one over all years.
    expect(screen.getByText(/About 8 final runs follow/)).toBeInTheDocument()
    expect(calls).not.toContain('POST /jobs/cal-1/stop')
    await userEvent.click(screen.getByRole('button', { name: 'Yes, stop and keep' }))
    expect(await screen.findByText(/The search stops and keeps/)).toBeInTheDocument()
    expect(screen.queryByRole('button', button)).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Cancel the run' })).toBeInTheDocument()
  })

  it('offers only to cancel before the search has a result', async () => {
    live({ progress: searching({ step: 'sensitivity' }), can_stop: false })
    expect(await screen.findByRole('button', { name: 'Cancel the run' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Stop and keep/ })).not.toBeInTheDocument()
  })

  it.each([
    [{ stopped_early: true, search_runs: 4 }, /stopped early, after 4 runs/],
    [{ stopped_early: false, search_runs: 300 }, /had already ended/],
  ])('tells what became of a request to stop', async (more, text) => {
    const progress = searching({ step: 'validation', done: 1, total: 1 })
    fakeApi({
      'GET /me': [200, ada],
      'GET /jobs/cal-1': [
        200,
        job({ status: 'succeeded', progress, scores, stop_requested: true }),
      ],
      'GET /jobs/cal-1/results': [200, { ...calibration(), ...more }],
    })
    open('/runs/cal-1')
    expect(await screen.findByText(text)).toBeInTheDocument()
    // Four runs of the search, the best again, and six for the statistics.
    expect(screen.getByText('11 of 11 runs')).toBeInTheDocument()
  })

  it('tells the time left from the speed so far', () => {
    const run = job({ progress: searching({ done: 29, total: 307 }) })
    const options = { ...DEFAULT_OPTIONS, params: null } as unknown as CalibrationOptions
    // 1 + 70 + 29 runs of 379 are done after 100 seconds.
    const now = Date.parse('2026-12-22T08:01:45Z')
    expect(secondsLeft(options, run, now)).toBeCloseTo(279)
    expect(secondsLeft({ ...options, distributed: true }, run, now)).toBeNull()
  })
})

describe('the validation', () => {
  it('is called clearly worse only when it is', () => {
    expect(validationVerdict(0.8, 0.7, 0.4)).toBe('')
    expect(validationVerdict(0.8, 0.6, 0.4)).toMatch(/clearly worse/)
    expect(validationVerdict(0.8, 0.4, 0.4)).toMatch(/not better than those before/)
    expect(validationVerdict(0.8, null, null)).toBe('')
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
