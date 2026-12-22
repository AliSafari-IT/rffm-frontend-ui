/** What the live page of a calibration works out from the messages of the runner. */
import type { CalibrationOptions, ModelRunDetail } from './api'
import { plannedRuns } from './calibration'

export interface SearchScores {
  /** The minimised value of each run; null when it gave no result. */
  values: (number | null)[]
  /** The lowest value up to each run. */
  best: (number | null)[]
  bestAt: number
  /** Limits of the chart. */
  top: number
  bottom: number
  /** Runs with a higher value than the chart shows. */
  above: number
  failed: number
}

/** From run number `from` on. null when no run has a value yet. */
export function searchScores(
  scores: NonNullable<ModelRunDetail['scores']>,
  from: number,
): SearchScores | null {
  const values = scores.slice(from).map(([value]) => value)
  const best: (number | null)[] = []
  let lowest: number | null = null
  let bestAt = -1
  values.forEach((v, i) => {
    if (v !== null && (lowest === null || v < lowest)) {
      lowest = v
      bestAt = i
    }
    best.push(lowest)
  })
  const sorted = values.filter((v) => v !== null).sort((a, b) => a - b)
  const bottom = sorted[0]
  if (bottom === undefined) return null
  // A few very bad runs would press all the others flat on the bottom of the chart.
  const high = sorted[Math.floor((sorted.length - 1) * 0.9)] ?? bottom
  const top = high > bottom ? high : bottom + Math.max(Math.abs(bottom) * 0.1, 1e-6)
  return {
    values,
    best,
    bestAt,
    top,
    bottom,
    above: sorted.filter((v) => v > top).length,
    failed: values.length - sorted.length,
  }
}

export interface Stage {
  step: 'reference' | 'sensitivity' | 'calibration' | 'validation'
  name: string
  done: number
  total: number
}

const NAMES: Record<Stage['step'], string> = {
  reference: 'Values you have now',
  sensitivity: 'Sensitivity',
  calibration: 'Search',
  validation: 'Best values, all years',
}

/** The steps with their model runs, also those that are still to come. */
export function stages(options: CalibrationOptions, run: ModelRunDetail): Stage[] {
  const plan = plannedRuns(options, options.params?.length ?? 6).map((step) => step.runs)
  const middle = plan.slice(2, -1).reduce((sum, runs) => sum + runs, 0)
  const totals: [Stage['step'], number][] = [
    ['reference', plan[0] ?? 0],
    ['sensitivity', plan[1] ?? 0],
  ]
  if (options.budget > 0) {
    totals.push(['calibration', middle], ['validation', plan.at(-1) ?? 0])
  }
  const { progress, scores } = run
  const now = progress ? totals.findIndex(([step]) => step === progress.step) : -1
  return totals.map(([step, planned], i) => {
    const finished = run.status === 'succeeded' || i < now
    let total = i === now && progress ? progress.total : planned
    // A search may end before it has used all its runs.
    if (step === 'calibration' && finished && scores?.length) {
      total = Math.min(planned, scores.length + middle - options.budget)
    }
    const done = finished ? total : i === now && progress ? Math.min(progress.done, total) : 0
    return { step, name: NAMES[step], done, total }
  })
}

/** Seconds until the end, from the speed so far. null while it is too early to tell. */
export function secondsLeft(options: CalibrationOptions, run: ModelRunDetail, now: number) {
  // The runs in the full grid are much slower than the others, so they tell nothing about them.
  if (run.status !== 'running' || !run.started_at || options.distributed) return null
  const steps = stages(options, run)
  const done = steps.reduce((sum, stage) => sum + stage.done, 0)
  const total = steps.reduce((sum, stage) => sum + stage.total, 0)
  if (done < 5) return null
  return ((now - Date.parse(run.started_at)) / 1000 / done) * (total - done)
}
