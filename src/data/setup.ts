/** What the modeler chose for a new calibration. It stays in this browser until the start. */
import { useCallback, useState } from 'react'
import { folderOf, isActive, type CalibrationOptions } from './api'
import { fewestRuns, METHODS, methodsFor, plannedRuns, type RunPlan } from './calibration'
import { addDays, daysBetween, isDay, periodText } from './dates'
import type { Finding, InputParameter, Inspection } from './inspection'
import type { Basin } from './useBasins'

export type StepId = 'basin' | 'data' | 'periods' | 'objective' | 'parameters' | 'search' | 'review'

/** The fields as text, because a number or a date that is being typed can be unfinished. */
export interface ParameterChoice {
  on?: boolean
  lower?: string
  upper?: string
}

export interface Setup {
  /** The settings file of the basin. null: not chosen yet. */
  path: string | null
  /** true: also check in the full grid. null: not chosen yet. */
  distributed: boolean | null
  /** The warnings that the modeler has seen and accepts, for this state of the data only. */
  accepted: { fingerprint: string; keys: string[] }
  dates: { calStart: string; calEnd: string; valStart: string; valEnd: string }
  noValidation: boolean
  objective: string | null
  /** Only what the modeler changed. */
  parameters: Record<string, ParameterChoice>
  /** Only what the modeler changed; the rest is suggested. */
  search: Partial<Search>
}

export interface Search {
  /** Test the parameters without a calibration after it. */
  onlyTest: boolean
  method: string
  budget: string
  trajectories: string
  seed: string
}

export const SUGGESTED: Search = {
  onlyTest: false,
  method: 'dds',
  budget: '300',
  trajectories: '10',
  seed: '1',
}

const NO_DATES = { calStart: '', calEnd: '', valStart: '', valEnd: '' }

// Nothing that decides the result is chosen for the modeler.
export const EMPTY: Setup = {
  path: null,
  distributed: null,
  accepted: { fingerprint: '', keys: [] },
  dates: NO_DATES,
  noValidation: false,
  objective: null,
  parameters: {},
  search: {},
}

/** Another basin has other dates and other parameter values. */
export const withBasin = (setup: Setup, path: string): Setup =>
  setup.path === path
    ? setup
    : { ...setup, path, dates: NO_DATES, noValidation: false, parameters: {} }

export const MODELS = [
  {
    distributed: false,
    name: 'Semi-distributed',
    about: 'The search uses averages per sub-basin. This is the fast model.',
  },
  {
    distributed: true,
    name: 'Semi-distributed, checked in the full grid',
    about:
      'The same search. The values before and after are also run with every grid cell. This adds 2 runs, which can be slow.',
  },
]

/* ---- input data ---- */

export const accepts = (setup: Setup, data: Inspection, finding: Finding) =>
  setup.accepted.fingerprint === data.fingerprint && setup.accepted.keys.includes(finding.key)

export function toggleAccepted(setup: Setup, data: Inspection, finding: Finding): Setup {
  const keys = setup.accepted.fingerprint === data.fingerprint ? setup.accepted.keys : []
  return {
    ...setup,
    accepted: {
      fingerprint: data.fingerprint,
      keys: keys.includes(finding.key)
        ? keys.filter((key) => key !== finding.key)
        : [...keys, finding.key],
    },
  }
}

/** What still stands in the way in the input data. */
export function openFindings(setup: Setup, data: Inspection) {
  const errors = data.findings.filter((f) => f.severity === 'error').length
  const warnings = data.findings.filter(
    (f) => f.severity === 'warning' && !accepts(setup, data, f),
  ).length
  return { errors, warnings }
}

/* ---- periods ---- */

export interface Periods {
  complete: boolean
  /** Why these periods cannot be used. */
  errors: string[]
  /** What the modeler should know about them. */
  notes: string[]
  /** Days of the record before the first scored day. null while that day is not known. */
  warmup: number | null
}

const ENOUGH_WARMUP = 365
// The API accepts no longer warm-up. What is before the first period is never scored anyway.
const LONGEST_WARMUP = 3650

/** The same rules as rffm-wetspa (check_periods), so that the modeler hears about them here. */
export function checkPeriods(setup: Setup, data: Inspection): Periods {
  const { calStart, calEnd, valStart, valEnd } = setup.dates
  const validates = !setup.noValidation
  const complete = [calStart, calEnd, ...(validates ? [valStart, valEnd] : [])].every(isDay)
  const errors: string[] = []
  const notes: string[] = []
  const { start, end } = data
  const pairs = [
    ['calibration', calStart, calEnd],
    ...(validates ? [['validation', valStart, valEnd]] : []),
  ] as [string, string, string][]
  for (const [name, from, to] of pairs) {
    if (!isDay(from) || !isDay(to)) continue
    if (to < from) errors.push(`The ${name} period ends before it starts.`)
    else if (start && end && (from < start || to > end)) {
      errors.push(`The ${name} period is not inside the data, ${periodText(start, end)}.`)
    }
  }
  if (complete && validates && !errors.length && calStart <= valEnd && valStart <= calEnd) {
    errors.push('Calibration and validation overlap, so the test would not be independent.')
  }
  const firsts = [calStart, ...(validates ? [valStart] : [])].filter(isDay).sort()
  const first = firsts[0]
  const warmup = start && first && first >= start ? daysBetween(start, first) : null
  if (complete && !errors.length) {
    if (warmup !== null && warmup < ENOUGH_WARMUP) {
      notes.push(
        `The warm-up is ${warmup} ${warmup === 1 ? 'day' : 'days'}. Groundwater often needs a year or more.`,
      )
    }
    if (!validates) {
      notes.push('Calibration only. Nothing will show if the values also work outside these years.')
    }
    for (const { start: jump } of data.findings.filter((f) => f.code === 'flow_jump')) {
      if (!jump) continue
      if (calStart < jump && calEnd >= jump) {
        notes.push(
          `The calibration years include the change in measured flow of ${jump.slice(0, 4)}. The search will look for a compromise between the two parts.`,
        )
      } else if (validates && calStart < jump !== valStart < jump) {
        notes.push(
          `The change in measured flow of ${jump.slice(0, 4)} lies between calibration and validation. A poor test score may then come from the data, not from the model.`,
        )
      } else if (validates && valStart < jump && valEnd >= jump) {
        notes.push(
          `The validation years include the change in measured flow of ${jump.slice(0, 4)}.`,
        )
      }
    }
  }
  return { complete, errors, notes, warmup }
}

export interface PeriodPreset {
  label: string
  dates: Setup['dates']
}

/** Ways to divide the record: a warm-up, then two parts to calibrate and one part to validate. */
export function periodPresets(data: Inspection): PeriodPreset[] {
  const { start, end } = data
  if (!start || !end) return []
  const divide = (last: string): Setup['dates'] | null => {
    const calStart = addDays(start, ENOUGH_WARMUP)
    const days = daysBetween(calStart, last)
    if (days < 2 * 365) return null
    let valStart = addDays(calStart, Math.round((days * 2) / 3))
    // Whole years are easier to read when the record is long enough.
    const newYear = `${Number(addDays(valStart, 183).slice(0, 4))}-01-01`
    if (days > 4 * 365 && newYear < last) valStart = newYear
    return { calStart, calEnd: addDays(valStart, -1), valStart, valEnd: last }
  }
  const options: PeriodPreset[] = []
  const all = divide(end)
  if (all) options.push({ label: 'Use the whole record', dates: all })
  const jump = data.findings.find((f) => f.code === 'flow_jump')?.start
  const early = jump && divide(addDays(jump, -1))
  if (early) options.push({ label: 'Stay before the change in measured flow', dates: early })
  return options
}

/* ---- parameters ---- */

export interface ParameterRow {
  parameter: InputParameter
  on: boolean
  lower: string
  upper: string
  /** The numbers of the two fields; null when a field holds no number. */
  range: [number, number] | null
  error: string
  /** The modeler gave another range than the suggested one. */
  changed: boolean
  /** The range goes beyond the usual one. This is allowed. */
  beyond: string
}

const SNOW = ['t0', 'k_snow', 'k_rain']

const asNumber = (text: string) => {
  const value = Number(text.trim().replace(',', '.'))
  return text.trim() === '' || !Number.isFinite(value) ? null : value
}

/** Those that are calibrated by default come first. Snow parameters need a basin with snow. */
export function parameterRows(setup: Setup, data: Inspection): ParameterRow[] {
  return data.parameters
    .filter((p) => data.snow || !SNOW.includes(p.name))
    .sort((a, b) => Number(b.calibrated) - Number(a.calibrated))
    .map((parameter) => {
      const choice = setup.parameters[parameter.name] ?? {}
      const on = choice.on ?? parameter.calibrated
      const lower = choice.lower ?? String(parameter.lower)
      const upper = choice.upper ?? String(parameter.upper)
      const [lo, hi] = [asNumber(lower), asNumber(upper)]
      const range: [number, number] | null = lo !== null && hi !== null ? [lo, hi] : null
      let error = ''
      if (on) {
        if (!range) error = 'Enter two numbers.'
        else if (range[0] >= range[1]) error = 'The lowest must be below the highest.'
        else if (parameter.log && range[0] <= 0) error = 'The lowest must be above 0.'
        else if (parameter.value < range[0] || parameter.value > range[1]) {
          error =
            'The present value is outside the range. Give a wider range, or change the value in the settings file of the basin.'
        }
      }
      const beyond =
        on && range && !error && (range[0] < parameter.lower || range[1] > parameter.upper)
          ? `This goes beyond the usual range, ${parameter.lower} to ${parameter.upper}. Values out there are rarely realistic.`
          : ''
      const changed = lo !== parameter.lower || hi !== parameter.upper
      return { parameter, on, lower, upper, range, error, changed, beyond }
    })
}

/* ---- search ---- */

export interface SearchCheck extends Search {
  /** Fewer runs cannot work with this method, objective and number of parameters. */
  fewest: number
  errors: Partial<Record<keyof Search, string>>
}

const whole = (text: string, from: number, to: number) => {
  const value = Number(text)
  return /^\d+$/.test(text.trim()) && value >= from && value <= to
}

export function checkSearch(setup: Setup, parameters: number): SearchCheck {
  const search = { ...SUGGESTED, ...setup.search }
  const objective = setup.objective ?? 'nse'
  const fewest = fewestRuns(search.method, objective, parameters)
  const errors: SearchCheck['errors'] = {}
  if (!search.onlyTest) {
    if (!methodsFor(objective).includes(search.method)) {
      errors.method = 'This method cannot use the objective you chose. Choose another method.'
    }
    if (!whole(search.budget, fewest, 5000)) {
      errors.budget = `Enter a whole number from ${fewest} to 5000.`
    }
  }
  if (!whole(search.trajectories, 2, 100)) {
    errors.trajectories = 'Enter a whole number from 2 to 100.'
  }
  if (!whole(search.seed, 0, 2 ** 31 - 1)) errors.seed = 'Enter a whole number.'
  return { ...search, fewest, errors }
}

/* ---- all together ---- */

export interface Missing {
  step: StepId
  text: string
}

export interface Check {
  /** What still must be done before the start. */
  missing: Missing[]
  /** What is sent to the runner; null while something is missing. */
  options: Partial<CalibrationOptions> | null
  periods: Periods | null
  parameters: ParameterRow[]
  search: SearchCheck
  /** Model runs of each step; null while they cannot be counted. */
  runs: RunPlan | null
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

/** `found`: the chosen basin is on the computer, also when its data were not checked yet. */
export function checkSetup(setup: Setup, basin: Basin | undefined, found = false): Check {
  const data = basin?.data
  const missing: Missing[] = []
  const miss = (wrong: unknown, step: StepId, text: string) => {
    if (wrong) missing.push({ step, text })
  }
  miss(!basin && !found, 'basin', 'Choose a basin')
  miss(!basin && found, 'data', 'Check the input data')
  miss(setup.distributed === null, 'basin', 'Choose a model')

  if (basin) {
    if (isActive(basin.latest)) {
      miss(true, 'data', 'Wait until the input data are checked')
    } else if (basin.latest.status !== 'succeeded' || basin.problem) {
      miss(true, 'data', 'Check the input data again')
    } else if (!data) {
      miss(true, 'data', 'Wait until the input data are loaded')
    }
  }
  if (data) {
    const { errors, warnings } = openFindings(setup, data)
    miss(errors, 'data', `Fix ${plural(errors, 'problem')} in the input data`)
    miss(warnings, 'data', `Look at ${plural(warnings, 'warning')} in the input data`)
  }

  const periods = data ? checkPeriods(setup, data) : null
  miss(
    !periods?.complete,
    'periods',
    setup.noValidation
      ? 'Choose the calibration period'
      : 'Choose the calibration and validation periods',
  )
  miss(periods?.errors.length, 'periods', 'Correct the periods')

  const parameters = data ? parameterRows(setup, data) : []
  const active = parameters.filter((row) => row.on)
  const search = checkSearch(setup, active.length || 6)
  miss(!search.onlyTest && !setup.objective, 'objective', 'Choose what to minimise')
  if (data) {
    miss(!active.length, 'parameters', 'Choose at least one parameter')
    miss(
      active.some((row) => row.error),
      'parameters',
      'Correct the ranges of the parameters',
    )
  }
  miss(Object.keys(search.errors).length, 'search', 'Correct the search settings')

  const settings = {
    distributed: setup.distributed === true,
    budget: search.onlyTest ? 0 : Number(search.budget),
    trajectories: Number(search.trajectories),
    objective: setup.objective ?? '',
  }
  const countable =
    active.length > 0 &&
    setup.distributed !== null &&
    !Object.keys(search.errors).length &&
    (search.onlyTest || setup.objective !== null)
  const runs = countable ? plannedRuns(settings, active.length) : null

  let options: Check['options'] = null
  if (!missing.length && data && periods) {
    const { calStart, calEnd, valStart, valEnd } = setup.dates
    options = {
      budget: settings.budget,
      // Without a search there is nothing to minimise, and no method.
      ...(!search.onlyTest && { objective: settings.objective, method: search.method }),
      trajectories: settings.trajectories,
      seed: Number(search.seed),
      distributed: settings.distributed,
      warmup_days: Math.min(periods.warmup ?? 0, LONGEST_WARMUP),
      validation_suffix: basin?.suffix ?? null,
      calibration: { start: calStart, end: calEnd },
      ...(!setup.noValidation && { validation: { start: valStart, end: valEnd } }),
      params: active.map((row) => row.parameter.name),
      ranges: Object.fromEntries(
        active.flatMap(({ parameter, range }) =>
          range ? [[parameter.name, { lower: range[0], upper: range[1] }]] : [],
        ),
      ),
      fingerprint: data.fingerprint,
    }
  }
  return { missing, options, periods, parameters, search, runs }
}

/** The whole calibration in one or two sentences. */
export function inWords(setup: Setup, check: Check, objective: string): string {
  const n = check.parameters.filter((row) => row.on).length
  const basin = folderOf(setup.path ?? '')
  const { calStart, calEnd, valStart, valEnd } = setup.dates
  const grid = setup.distributed
    ? check.search.onlyTest
      ? ' Also run the present values in the fully distributed model.'
      : ' Also run the values before and after in the fully distributed model.'
    : ''
  if (check.search.onlyTest) {
    return `Test how much ${plural(n, 'parameter')} change the flow of ${basin} from ${periodText(calStart, calEnd)}. Nothing is calibrated.${grid}`
  }
  const test = setup.noValidation
    ? 'There is no validation period.'
    : `Then test them from ${periodText(valStart, valEnd)}.`
  return `Calibrate ${basin} with the semi-distributed model. Find values for ${plural(n, 'parameter')} that make ${objective} as small as possible from ${periodText(calStart, calEnd)}. ${test}${grid}`
}

export const methodName = (method: string) => METHODS[method]?.split(':')[0] ?? method

/* ---- kept in the browser ---- */

const isText = (v: unknown): v is string => typeof v === 'string'
const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v)

function read(key: string): Setup {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (!isRecord(saved)) return EMPTY
    const accepted = isRecord(saved.accepted) ? saved.accepted : {}
    const dates = isRecord(saved.dates) ? saved.dates : {}
    const search = isRecord(saved.search) ? saved.search : {}
    const day = (name: keyof Setup['dates']) => (isText(dates[name]) ? dates[name] : '')
    const parameters = Object.entries(isRecord(saved.parameters) ? saved.parameters : {}).map(
      ([name, v]): [string, ParameterChoice] => [
        name,
        isRecord(v)
          ? {
              ...(typeof v.on === 'boolean' && { on: v.on }),
              ...(isText(v.lower) && { lower: v.lower }),
              ...(isText(v.upper) && { upper: v.upper }),
            }
          : {},
      ],
    )
    return {
      path: isText(saved.path) ? saved.path : null,
      distributed: typeof saved.distributed === 'boolean' ? saved.distributed : null,
      accepted:
        isText(accepted.fingerprint) && Array.isArray(accepted.keys)
          ? { fingerprint: accepted.fingerprint, keys: accepted.keys.filter(isText) }
          : EMPTY.accepted,
      dates: {
        calStart: day('calStart'),
        calEnd: day('calEnd'),
        valStart: day('valStart'),
        valEnd: day('valEnd'),
      },
      noValidation: saved.noValidation === true,
      objective: isText(saved.objective) ? saved.objective : null,
      parameters: Object.fromEntries(parameters),
      search: {
        ...(typeof search.onlyTest === 'boolean' && { onlyTest: search.onlyTest }),
        ...(isText(search.method) && { method: search.method }),
        ...(isText(search.budget) && { budget: search.budget }),
        ...(isText(search.trajectories) && { trajectories: search.trajectories }),
        ...(isText(search.seed) && { seed: search.seed }),
      },
    }
  } catch {
    return EMPTY // nothing saved, or this browser does not allow it
  }
}

export type Change = (update: (before: Setup) => Setup) => void

/** The choices of this person, kept through a reload of the page. */
export function useSetup(userId: string) {
  const key = `rffm.calibration.${userId}`
  const [setup, setSetup] = useState(() => read(key))
  const change: Change = useCallback(
    (update) =>
      setSetup((before) => {
        const next = update(before)
        try {
          localStorage.setItem(key, JSON.stringify(next))
        } catch {
          // The page works without it; only a reload then starts again.
        }
        return next
      }),
    [key],
  )
  return { setup, change }
}
