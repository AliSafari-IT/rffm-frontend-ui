import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Ensemble, SampledEffect } from '../data/ensembles'
import { rangeProblem, rangesOf } from '../data/ensembles'
import { fakeApi, open } from './fakeApi'

const WHEN = '2027-01-01T10:00:00Z'
const job = (id: string, more = {}) => ({
  id,
  type: 'run_model',
  owner_id: 'a',
  config_path: 'creek/run/calibrated.json',
  solver: 'wetspa',
  status: 'succeeded',
  attempts: 1,
  runner: 'Laptop',
  error: null,
  created_at: WHEN,
  started_at: WHEN,
  finished_at: '2027-01-01T10:02:00Z',
  ...more,
})
const member = (position: number, title: string) => ({
  position,
  role: position ? 'alternative' : 'baseline',
  title,
  scenario_id: `sc${position}`,
  revision: 1,
  land_cover: null,
  run: job(`r${position}`),
  attempts: 1,
})
const experiment = (more = {}) => ({
  id: 'e1',
  study_id: 's1',
  title: 'Upper town',
  config_path: 'creek/run/calibrated.json',
  points: [{ name: 'bridge', subbasin: 3 }],
  evidence: null,
  members: [member(0, 'Now'), member(1, 'Town'), member(2, 'Forest')],
  analyses: [],
  ensembles: [],
  created_at: WHEN,
  created_by: 'a',
  ...more,
})
const STUDY = {
  id: 's1',
  project_id: 'p1',
  title: 'Towns',
  question: 'Do floods grow?',
  archived: false,
  created_at: WHEN,
  updated_at: WHEN,
  notes: [],
  experiments: [],
}
const effect = (position: number, place: string, more: Partial<SampledEffect> = {}) => ({
  position,
  place,
  measure: 'max_m3s' as const,
  baseline: { low: 8, median: 10, high: 12 },
  difference: { low: 1, median: 2, high: 4 },
  percent: { low: 11, median: 21, high: 34 },
  higher: 50,
  lower: 10,
  parameters: [
    { name: 'ki', with_effect: -0.75, with_baseline: 0.5 },
    { name: 'kg', with_effect: 0.1, with_baseline: null },
  ],
  ...more,
})
const ensemble = (result: object | null, status = 'succeeded') =>
  ({
    job: job('j1', { status, parameter_sets: 100, started_at: new Date().toISOString() }),
    sets: 100,
    created_at: WHEN,
    experiment_id: 'e1',
    plan: {
      sets: 100,
      seed: 7,
      ranges: {
        ki: { lower: 1, upper: 5, logarithmic: false },
        kg: { lower: 0.0001, upper: 0.02, logarithmic: true },
      },
      warmup_days: 365,
      water_year_month: 10,
      time_label: 'start',
    },
    alternatives: ['Town', 'Forest'],
    result: result && {
      algorithm: 'rffm-uncertainty 1',
      generator: 'rffm-simulation-engine 0.7.0',
      results_sha256: '0'.repeat(64),
      ran: 98,
      failed: 2,
      left_out: 0,
      used: 98,
      errors: ['No water.'],
      scores: {
        nse: { low: -0.2, median: 0.5, high: 0.7 },
        kge: { low: 0.1, median: 0.6, high: 0.8 },
        highest_nse: 0.72,
        highest_kge: 0.81,
      },
      controlled: [true, false],
      correlation_limit: 0.2,
      refused: null,
      effects: [
        effect(1, 'basin_outlet'),
        effect(2, 'basin_outlet'),
        effect(1, 'bridge', { percent: { low: 11, median: 21, high: 89958 } }),
      ],
      limitations: ['It is not a confidence interval.'],
      ...result,
    },
  }) as unknown as Ensemble

const SETS = '/experiments/e1/ensembles/j1'
function start(path: string, answers: Parameters<typeof fakeApi>[0] = {}) {
  const calls = fakeApi({
    'GET /me': [200, { id: 'a', email: 'ada@example.com', roles: ['modeler'] }],
    'GET /runners': [200, []],
    'GET /studies/s1': [200, STUDY],
    'GET /experiments/e1': [200, experiment()],
    [`GET ${SETS}`]: [200, ensemble({})],
    ...answers,
  })
  return { router: open(path), calls }
}

afterEach(() => vi.unstubAllGlobals())

describe('the ranges', () => {
  const row = { name: 'kg', use: true, lower: '0.1', upper: '0.2', logarithmic: true }
  it('are checked before they are sent', () => {
    expect(rangeProblem([row])).toBeUndefined()
    expect(rangeProblem([{ ...row, use: false }])).toMatch(/at least one/)
    expect(rangeProblem([{ ...row, lower: '' }])).toMatch(/below the highest/)
    expect(rangeProblem([{ ...row, upper: '0.1' }])).toMatch(/below the highest/)
    expect(rangeProblem([{ ...row, lower: '0' }])).toMatch(/above 0/)
    expect(rangesOf([row, { ...row, name: 'ki', use: false }])).toEqual({
      kg: { lower: 0.1, upper: 0.2, logarithmic: true },
    })
  })
})

describe('the plan of many parameter sets', () => {
  it('starts with typed ranges, and tells how long it takes', async () => {
    const sent: unknown[] = []
    const { router } = start('/experiments/e1', {
      'POST /experiments/e1/ensembles': (body) => {
        sent.push(body)
        return [201, ensemble(null, 'queued')]
      },
      [`GET ${SETS}`]: [200, ensemble(null, 'queued')],
      'GET /jobs/j1': [200, { ...job('j1', { status: 'queued' }), log: [], options: null }],
    })
    const person = userEvent.setup()
    await person.click(
      await screen.findByRole('button', { name: 'Plan runs with many parameter sets' }),
    )
    expect(screen.getByText('Choose at least one parameter.')).toBeInTheDocument()
    await person.click(screen.getByRole('checkbox', { name: 'ki' }))
    await person.type(screen.getByRole('spinbutton', { name: 'Lowest ki' }), '1')
    await person.type(screen.getByRole('spinbutton', { name: 'Highest ki' }), '5')
    expect(screen.getByText(/300 runs on your computer/)).toHaveTextContent('up to 10.0 hours')
    await person.click(screen.getByRole('button', { name: 'Start 300 runs' }))
    await waitFor(() => expect(router.state.location.pathname).toBe('/experiments/e1/sets/j1'))
    expect(sent).toEqual([
      {
        sets: 100,
        seed: null,
        ranges: { ki: { lower: 1, upper: 5, logarithmic: true } },
        warmup_days: 365,
        water_year_month: 10,
        time_label: 'start',
      },
    ])
  })

  it('refuses more runs than the API does, and lists what was made', async () => {
    start('/experiments/e1', {
      'GET /experiments/e1': [
        200,
        experiment({
          members: Array.from({ length: 11 }, (_, n) => member(n, `M${n}`)),
          ensembles: [{ job: job('j1', { status: 'running' }), sets: 100, created_at: WHEN }],
        }),
      ],
    })
    const link = await screen.findByRole('link', { name: /100 parameter sets of/ })
    expect(link).toHaveAttribute('href', '/experiments/e1/sets/j1')
    const person = userEvent.setup()
    await person.click(screen.getByRole('button', { name: /Plan runs/ }))
    await person.click(screen.getByRole('checkbox', { name: 'ki' }))
    await person.type(screen.getByRole('spinbutton', { name: 'Lowest ki' }), '1')
    await person.type(screen.getByRole('spinbutton', { name: 'Highest ki' }), '5')
    const sets = screen.getByRole('spinbutton', { name: 'Parameter sets' })
    await person.clear(sets)
    await person.type(sets, '400')
    expect(screen.getByText(/at most 272 sets/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Start' })).toBeDisabled()
  })
})

describe('the effects over many parameter sets', () => {
  it('shows intervals, influence and limits, and lets the person choose what counts', async () => {
    const { calls } = start('/experiments/e1/sets/j1', {
      [`GET ${SETS}?min_nse=0.5`]: [
        200,
        ensemble({ used: 12, left_out: 86, effects: [], refused: '12 sets are too few' }),
      ],
    })
    expect(await screen.findByText('98 of 100 sets count.')).toBeInTheDocument()
    expect(screen.getByText(/2 failed: No water\./)).toBeInTheDocument()
    expect(screen.getByText(/Not a controlled comparison: Forest/)).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Highest flow: change of each/ })).toBeInTheDocument()
    const table = screen.getByRole('region', { name: 'All measures' })
    expect(within(table).getAllByRole('row')).toHaveLength(3)
    expect(within(table).getAllByText('+11 % to +34 %')).toHaveLength(2)
    const influence = screen.getByRole('region', { name: 'Influence of parameters' })
    const [, town] = within(influence).getAllByRole('row')
    expect(town).toHaveTextContent('Town−0.75(0.10)')
    expect(screen.getByText('It is not a confidence interval.')).toBeInTheDocument()

    expect(screen.getByText('Change from the baseline, %')).toBeInTheDocument()
    const person = userEvent.setup()
    await person.selectOptions(screen.getByLabelText('Place'), 'bridge')
    // Of a flow near zero
    expect(within(table).getByText('+11 % to over +1000 %')).toBeInTheDocument()
    expect(screen.getByText('Change from the baseline, m³/s')).toBeInTheDocument()
    expect(within(table).getAllByRole('row')).toHaveLength(2)

    await person.type(screen.getByLabelText('Lowest NSE that counts'), '0.5')
    await person.click(screen.getByRole('button', { name: 'Use these sets' }))
    expect(await screen.findByText('12 of 100 sets count.')).toBeInTheDocument()
    expect(screen.getByText(/12 sets are too few/)).toBeInTheDocument()
    expect(calls).toContain(`GET ${SETS}?min_nse=0.5`)
    expect(screen.getByRole('link', { name: 'Report' })).toHaveAttribute(
      'href',
      `/api${SETS}/files/report.md?min_nse=0.5`,
    )
  })

  it('has no choice of a score without measured flow', async () => {
    start('/experiments/e1/sets/j1', { [`GET ${SETS}`]: [200, ensemble({ scores: null })] })
    expect(await screen.findByText('98 of 100 sets count.')).toBeInTheDocument()
    expect(screen.queryByLabelText('Lowest NSE that counts')).not.toBeInTheDocument()
  })

  it('shows the progress while it runs, also on the page of the run', async () => {
    const run = {
      ...job('j1', { status: 'running', parameter_sets: 100, experiment_id: 'e1' }),
      log: [],
      options: null,
      progress: { step: 'ensemble', model: null, done: 30, total: 300 },
    }
    const answers = {
      [`GET ${SETS}`]: [200, ensemble(null, 'running')],
      'GET /jobs/j1': [200, run],
    } as const
    start('/experiments/e1/sets/j1', answers as never)
    expect(await screen.findByText('30 of 300 runs')).toBeInTheDocument()
  })

  it('is linked from a finished run', async () => {
    const run = {
      ...job('j1', { parameter_sets: 100, experiment_id: 'e1' }),
      log: [],
      options: null,
      progress: { step: 'ensemble', model: null, done: 300, total: 300 },
    }
    start('/runs/j1', { 'GET /jobs/j1': [200, run] })
    expect(await screen.findByRole('link', { name: 'See the effects' })).toHaveAttribute(
      'href',
      '/experiments/e1/sets/j1',
    )
  })
})
