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

export const DEFAULT_OPTIONS: CalibrationOptions = {
  method: 'dds',
  objective: 'nse',
  budget: 300,
  trajectories: 10,
  warmup_days: 365,
  validation_suffix: null,
  distributed: false,
}

/** GML minimises a sum of squares, so it cannot use every objective. */
export const methodsFor = (objective: string) =>
  Object.keys(METHODS).filter(
    (method) => method !== 'gml' || ['nse', 'sse', 'boxcox', 'boxcox_arima'].includes(objective),
  )

/** Fewer model runs than this cannot work with the six parameters (rffm-wetspa, check_budget). */
export function fewestRuns(method: string, objective: string): number {
  if (method !== 'gml') return objective.startsWith('boxcox') ? 4 : 2
  return { boxcox: 25, boxcox_arima: 30 }[objective] ?? 10
}

/** The fields as text, because a number that is being typed can be empty for a moment. */
export interface CalibrationChoice {
  only_sensitivity: boolean
  method: string
  objective: string
  budget: string
  trajectories: string
  warmup_days: string
  validation_suffix: string
  distributed: boolean
}

export function toChoice(options: CalibrationOptions): CalibrationChoice {
  return {
    only_sensitivity: options.budget === 0,
    method: options.method,
    objective: options.objective,
    budget: String(options.budget),
    trajectories: String(options.trajectories),
    warmup_days: String(options.warmup_days),
    validation_suffix: options.validation_suffix ?? '',
    distributed: options.distributed,
  }
}

export function toOptions(choice: CalibrationChoice): CalibrationOptions {
  return {
    method: choice.method,
    objective: choice.objective,
    budget: choice.only_sensitivity ? 0 : Number(choice.budget),
    trajectories: Number(choice.trajectories),
    warmup_days: Number(choice.warmup_days),
    validation_suffix: choice.validation_suffix || null,
    distributed: choice.distributed,
  }
}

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
