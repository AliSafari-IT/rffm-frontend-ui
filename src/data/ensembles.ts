/** Many parameter sets for an experiment: types of the API, and texts for people. */
import type { components } from './api.generated'

type Schemas = components['schemas']
export type Ensemble = Schemas['EnsembleOut']
export type NewEnsemble = Schemas['NewEnsemble']
export type EnsembleResult = Schemas['EnsembleResult']
export type SampledEffect = Schemas['SampledEffect']
export type SetMeasure = SampledEffect['measure']
export type ParameterName = keyof NewEnsemble['ranges']

/** The feature of a runner that can do it. */
export const ENSEMBLE = 'ensemble'
export const FEWEST_SETS = 20
export const MOST_SETS = 500
export const MOST_RUNS = 3000

export const SET_MEASURES: Record<SetMeasure, string> = {
  max_m3s: 'Highest flow',
  annual_maximum: 'Mean of the yearly highest flows',
  mean_m3s: 'Mean flow',
  q95_m3s: 'High flow (exceeded 5 % of the time)',
  q50_m3s: 'Median flow',
  q05_m3s: 'Low flow (exceeded 95 % of the time)',
}

/** Only sets with these scores count. */
export interface LowestScores {
  min_nse?: number
  min_kge?: number
}

export const setsPage = (experimentId: string, jobId: string) =>
  `/experiments/${experimentId}/sets/${jobId}`

/** One row of the form. The texts are what the person typed. */
export interface RangeRow {
  name: string
  use: boolean
  lower: string
  upper: string
  logarithmic: boolean
}

/** What is wrong with the ranges, or nothing. */
export function rangeProblem(rows: RangeRow[]): string | undefined {
  const used = rows.filter((row) => row.use)
  if (used.length === 0) return 'Choose at least one parameter.'
  for (const { name, lower, upper, logarithmic } of used) {
    const [low, high] = [Number(lower), Number(upper)]
    if (lower.trim() === '' || upper.trim() === '' || !(low < high)) {
      return `${name}: the lowest value must be below the highest.`
    }
    if (logarithmic && low <= 0) return `${name}: a logarithmic scale needs values above 0.`
  }
  return undefined
}

export const rangesOf = (rows: RangeRow[]): NewEnsemble['ranges'] =>
  Object.fromEntries(
    rows
      .filter((row) => row.use)
      .map(({ name, lower, upper, logarithmic }) => [
        name,
        { lower: Number(lower), upper: Number(upper), logarithmic },
      ]),
  )
