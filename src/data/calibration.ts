/** The choices for a calibration, and its result file. */
import type { CalibrationOptions } from './api'
import {
  damaged,
  isNumber,
  isObject,
  object,
  readBundle,
  ResultsFileError,
  type Json,
} from './resultsFile'
import type { ModelResults, Variant } from './sampleRuns'

export const OBJECTIVES: Record<string, string> = {
  nse: 'Nash–Sutcliffe efficiency (NSE)',
  am: 'Aggregated measure (AM)',
  log_nse: 'NSE for low flows (log flows)',
  kge: 'Kling–Gupta efficiency (KGE)',
  sse: 'Sum of squared errors',
  boxcox: 'Squared errors after a Box–Cox transformation',
  boxcox_arima: 'Box–Cox transformation with an ARIMA error model',
}

export const METHODS: Record<string, string> = {
  dds: 'DDS: Dynamically Dimensioned Search',
  sce: 'SCE-UA: Shuffled Complex Evolution',
  de: 'DE: Differential Evolution',
  gml: 'GML: Gauss–Marquardt–Levenberg',
  lhs: 'LHS: Latin hypercube sampling',
}

/** For the choice on the setup page: what is minimised, and what it is good for. */
export const OBJECTIVE_CHOICES: {
  key: string
  name: string
  formula: string
  use: string
  looksAt: string
}[] = [
  {
    key: 'nse',
    name: 'Nash–Sutcliffe (NSE)',
    formula: '1 − NSE',
    use: 'Follows the flood peaks. Most used in hydrology.',
    looksAt:
      'Errors are squared, so a few high flows decide the result. The same percentage error counts far more in a wet month than in a dry one.',
  },
  {
    key: 'am',
    name: 'Aggregated measure (AM)',
    formula: '1 − AM',
    use: 'Balances shape, peaks and total water volume.',
    looksAt:
      'AM is the average of three parts: how well the shape and size of the variations match, the Nash–Sutcliffe efficiency, and how close the total volume is.',
  },
  {
    key: 'kge',
    name: 'Kling–Gupta (KGE)',
    formula: '1 − KGE',
    use: 'Balances timing, variation and mean flow.',
    looksAt:
      'KGE combines three parts: the correlation in time, the ratio of the variations, and the ratio of the mean flows.',
  },
  {
    key: 'log_nse',
    name: 'Low flows (log NSE)',
    formula: '1 − NSE of log Q',
    use: 'Follows dry periods and groundwater flow.',
    looksAt: 'Errors are compared as ratios, so dry months count as much as wet ones.',
  },
  {
    key: 'boxcox',
    name: 'Box–Cox residuals',
    formula: 'Σ (transformed error)²',
    use: 'High and low flows count more equally.',
    looksAt:
      'The transformation shrinks high flows, so wet months still count more, but far less than with plain squared errors.',
  },
  {
    key: 'boxcox_arima',
    name: 'Box–Cox with ARIMA errors',
    formula: 'Σ (independent error)²',
    use: 'As Box–Cox, and removes the link between the errors of following days. The method of Safari (2012).',
    looksAt:
      'After the transformation, the part of each error that follows from the days before is removed. Only the new, independent part is squared and summed.',
  },
  {
    key: 'sse',
    name: 'Sum of squared errors',
    formula: 'Σ (Q measured − Q simulated)²',
    use: 'Has the same best values as Nash–Sutcliffe.',
    looksAt: 'Errors are squared, so a few high flows decide the result.',
  },
]

export const METHOD_CHOICES: { key: string; name: string; use: string }[] = [
  {
    key: 'dds',
    name: 'DDS',
    use: 'Searches widely first, then closer to the best. Good when model runs are slow.',
  },
  { key: 'sce', name: 'SCE-UA', use: 'Several groups search together. Thorough, needs more runs.' },
  {
    key: 'de',
    name: 'Differential evolution',
    use: 'A population that improves by mixing. Needs more runs.',
  },
  {
    key: 'gml',
    name: 'GML, the method of PEST',
    use: 'Follows the slope from the present values. Quick, but can stop in a local best.',
  },
  {
    key: 'lhs',
    name: 'Latin hypercube',
    use: 'Spreads the runs evenly without learning. For comparison.',
  },
]

/** GML minimises a sum of squares, so it cannot use every objective. */
export const methodsFor = (objective: string) =>
  Object.keys(METHODS).filter((method) => method !== 'gml' || LEAST_SQUARES.includes(objective))

const LEAST_SQUARES = ['nse', 'sse', 'boxcox', 'boxcox_arima']
const ARIMA_COEFFICIENTS = 2

/** Fewer model runs than this cannot work (rffm-wetspa, check_budget). */
export function fewestRuns(method: string, objective: string, parameters = 6): number {
  const extra = objective === 'boxcox_arima' ? ARIMA_COEFFICIENTS : 0
  const needed = method === 'gml' ? parameters + extra + 4 : 2
  if (!objective.startsWith('boxcox')) return needed
  // Two calibrations share the runs, and the first one gets 40 %.
  const first = (runs: number) => Math.max(2, Math.floor(runs * 0.4))
  let runs = needed
  while (Math.min(first(runs), runs - first(runs)) < needed) runs++
  return runs
}

/** The runs that still follow when the search is stopped: the best one again, and those after it. */
export function runsAfterStop(
  options: Pick<CalibrationOptions, 'distributed' | 'objective'>,
  parameters: number,
): number {
  const arima = options.objective === 'boxcox_arima' ? ARIMA_COEFFICIENTS : 0
  const statistics = LEAST_SQUARES.includes(options.objective) ? parameters + arima : 0
  return 1 + statistics + (options.distributed ? 2 : 1)
}

/** What the model runs are for, in the order of the calibration. */
export type RunPlan = { name: string; runs: number }[]

/** As rffm-wetspa counts them (calibrate_basin and planned_runs), with the whole budget used. */
export function plannedRuns(
  options: Pick<CalibrationOptions, 'distributed' | 'budget' | 'trajectories' | 'objective'>,
  parameters: number,
): RunPlan {
  const { distributed, budget, trajectories, objective } = options
  const ends = distributed ? 2 : 1
  const both = distributed ? ', in both models' : ''
  const plan: RunPlan = [
    { name: `The values you have now${both}`, runs: ends },
    { name: 'Sensitivity analysis', runs: trajectories * (parameters + 1) },
  ]
  if (budget === 0) return plan
  const arima = objective === 'boxcox_arima' ? ARIMA_COEFFICIENTS : 0
  plan.push(
    { name: 'Search', runs: budget },
    {
      name: 'Extra runs that prepare the search and repeat the best one',
      runs: 1 + (objective.startsWith('boxcox') ? 1 : 0) + arima,
    },
  )
  if (LEAST_SQUARES.includes(objective)) {
    plan.push({ name: 'Statistics of the best values', runs: parameters + arima })
  }
  plan.push({ name: `The best values, over all years${both}`, runs: ends })
  return plan
}

export const sumRuns = (plan: RunPlan) => plan.reduce((sum, { runs }) => sum + runs, 0)

/** The measures of a run in one period; null where undefined. */
export type Measures = Record<
  'am' | 'nse' | 'nse_high' | 'log_nse' | 'kge' | 'pbias',
  number | null
>

export interface CalibrationRun {
  name: 'reference' | 'calibrated'
  model: Variant
  calibration: Measures
  validation: Measures | null
}

export interface CalibratedParameter {
  name: string
  lower: number
  upper: number
  reference: number
  /** null after a sensitivity analysis only */
  calibrated: number | null
}

export interface CalibrationResults {
  /** Where the calibration is, inside the runner's folder. */
  folder: string | null
  calibrated: boolean
  /** How many runs the search did before it was asked to stop. null: it was not stopped. */
  stoppedAfter: number | null
  periods: { calibration: [string, string]; validation: [string, string] | null }
  runs: CalibrationRun[]
  parameters: CalibratedParameter[]
  /** The most influential parameter first. */
  sensitivity: { name: string; effect: number | null }[]
  results: ModelResults
}

function list(parent: Json, key: string): Json[] {
  const v = parent[key]
  if (!Array.isArray(v) || !v.every(isObject)) throw damaged(`“${key}” is missing`)
  return v
}

function text(parent: Json, key: string): string {
  const v = parent[key]
  if (typeof v !== 'string') throw damaged(`“${key}” is missing`)
  return v
}

function number(parent: Json, key: string): number {
  const v = parent[key]
  if (!isNumber(v)) throw damaged(`“${key}” is not a number`)
  return v
}

function period(v: unknown): [string, string] {
  if (!Array.isArray(v) || typeof v[0] !== 'string' || typeof v[1] !== 'string') {
    throw damaged('a period is missing')
  }
  return [v[0].slice(0, 10), v[1].slice(0, 10)]
}

function measures(v: Json): Measures {
  const value = (key: string) => (isNumber(v[key]) ? v[key] : null)
  return {
    am: value('am'),
    nse: value('nse'),
    nse_high: value('nse_high'),
    log_nse: value('log_nse'),
    kge: value('kge'),
    pbias: value('pbias'),
  }
}

/** Format: rffm-wetspa docs/io-spec.md, "Calibration bundle". The runner adds `folder`. */
export function readCalibration(data: unknown): CalibrationResults {
  if (!isObject(data) || data.format !== 'rffm-calibration') {
    throw new ResultsFileError('This is not the result of a calibration.')
  }
  if (data.schema !== 1) {
    throw new ResultsFileError(
      `This calibration has format version ${String(data.schema)}, and this page reads version 1.`,
    )
  }
  const periods = object(data, 'periods')
  const runs = list(data, 'runs').map((r): CalibrationRun => {
    if (r.name !== 'reference' && r.name !== 'calibrated') throw damaged('a run has no name')
    if (r.model !== 'semi' && r.model !== 'distributed') throw damaged('a run has no model')
    return {
      name: r.name,
      model: r.model,
      calibration: measures(object(r, 'calibration')),
      validation: isObject(r.validation) ? measures(r.validation) : null,
    }
  })
  return {
    folder: typeof data.folder === 'string' ? data.folder : null,
    calibrated: runs.some((r) => r.name === 'calibrated'),
    stoppedAfter: data.stopped_early === true ? number(data, 'search_runs') : null,
    periods: {
      calibration: period(periods.calibration),
      validation: periods.validation ? period(periods.validation) : null,
    },
    runs,
    parameters: list(data, 'parameters').map((p) => ({
      name: text(p, 'name'),
      lower: number(p, 'lower'),
      upper: number(p, 'upper'),
      reference: number(p, 'reference'),
      calibrated: isNumber(p.calibrated) ? p.calibrated : null,
    })),
    sensitivity: list(object(data, 'sensitivity'), 'parameters')
      .map((p) => {
        const effect = object(p, 'mu_star').am
        return {
          name: text(p, 'name'),
          rank: number(p, 'rank'),
          effect: isNumber(effect) ? effect : null,
        }
      })
      .sort((a, b) => a.rank - b.rank)
      .map(({ name, effect }) => ({ name, effect })),
    results: readBundle(data.results),
  }
}
