/**
 * What the form of a scenario holds, and how it becomes a run config and back. What a config has and
 * the form does not show, such as outputs, stays as it is.
 */
import type { BoundaryFile, Computer, FieldError, FloodModel, RunConfig } from './api'
import { canRun } from './models'

export const SFINCS = 'sfincs'

/** The first version of the runner that takes uploaded files, and flow or level at a place. */
export const UPLOADS_SINCE = '0.5.0'

/** The tables of WetSpa that a scenario can replace. */
export const TABLES = {
  precip_file: 'Rainfall',
  pet_file: 'Potential evapotranspiration',
  temp_file: 'Temperature',
  obs_discharge_file: 'Measured flow',
} as const
export type Table = keyof typeof TABLES

export interface Place {
  /** Only for the page: tells the rows apart. */
  key: number
  type: 'discharge' | 'water_level'
  name: string
  /** "x, y", or a name that the flood model knows. */
  at: string
  /** null: one value during the whole run. */
  path: string | null
  value: string
}

export interface Draft {
  solver: string
  title: string
  path: string
  start: string
  end: string
  /** WetSpa: the coordinate system and gauges of a flood model that needs the flow. */
  crs: string
  gauges: string[]
  tables: Record<Table, string>
  model: string
  routing: string
  drainage: string
  /** One per line: name and value. */
  parameters: string
  /** SFINCS: one file with the flow of all gauges, or the flow at each place. */
  flow: 'file' | 'places'
  inflow: string
  places: Place[]
  advection: string
  alpha: string
}

let last = 0
export const newPlace = (type: Place['type'], given: Partial<Place> = {}): Place => ({
  key: ++last,
  type,
  name: '',
  at: '',
  path: null,
  value: '',
  ...given,
})

/** A name for a new place that no other place has. */
export function freeName(type: Place['type'], places: Place[]): string {
  const start = type === 'discharge' ? 'river' : 'level'
  for (let n = 1; ; n++) {
    if (!places.some(({ name }) => name === `${start}_${n}`)) return `${start}_${n}`
  }
}

/** For an input of the type datetime-local. */
export const minute = (time: string | null | undefined) => (time ?? '').slice(0, 16)

const text = (value: unknown) => (value == null ? '' : String(value))

const NOTHING: Omit<RunConfig, 'solver' | 'title'> = { domain: { path: '' } }

/** The form for a config, or an empty one for a new scenario. */
export function draftOf(solver: string, config?: RunConfig): Draft {
  const { domain, inputs, boundaries = [], time, options = {} } = config ?? NOTHING
  const inflow = boundaries.find((each) => each.type === 'inflow_file')
  const places = boundaries.flatMap((each) =>
    each.type === 'inflow_file'
      ? []
      : newPlace(each.type, {
          name: each.name,
          at: typeof each.at === 'string' ? each.at : each.at.join(', '),
          path: each.path ?? null,
          value: text(each.value),
        }),
  )
  const table = (name: Table) => inputs?.[name] ?? ''
  return {
    solver,
    title: config?.title ?? '',
    path: domain.path,
    start: minute(time?.start),
    end: minute(time?.end),
    crs: domain.crs ?? '',
    gauges: Array.isArray(options.inflow_gauges) ? options.inflow_gauges.map(String) : [],
    tables: {
      precip_file: table('precip_file'),
      pet_file: table('pet_file'),
      temp_file: table('temp_file'),
      obs_discharge_file: table('obs_discharge_file'),
    },
    model: text(options.model),
    routing: text(options.routing),
    drainage: text(options.drainage_exponent),
    parameters: Object.entries((options.parameters ?? {}) as Record<string, unknown>)
      .map(([name, value]) => `${name} ${text(value)}`)
      .join('\n'),
    flow: places.some(({ type }) => type === 'discharge') && !inflow ? 'places' : 'file',
    inflow: inflow?.path ?? '',
    places,
    advection: text(options.advection),
    alpha: text(options.alpha),
  }
}

/** "x, y" or the name of a place. null: neither. */
function placeOf(at: string): [number, number] | string | null {
  const trimmed = at.trim()
  if (/^[A-Za-z0-9_]{1,64}$/.test(trimmed) && !/^\d+$/.test(trimmed)) return trimmed
  const parts = trimmed.split(/\s*[,;]\s*|\s+/)
  const [x, y] = parts.map(Number)
  return parts.length === 2 && parts.every(Boolean) && Number.isFinite(x) && Number.isFinite(y)
    ? [x!, y!]
    : null
}

const numberOf = (typed: string) => (typed.trim() === '' ? NaN : Number(typed))

export interface Made {
  config: RunConfig
  /** What the form can tell by itself. The API checks the rest. */
  problems: string[]
}

/** The config that the form describes. `base`: the one that it started from. */
export function configOf(draft: Draft, base?: RunConfig): Made {
  const problems: string[] = []
  const need = (ok: unknown, problem: string) => {
    if (!ok) problems.push(problem)
  }
  const wetspa = draft.solver !== SFINCS
  need(draft.title.trim(), 'Give the run a name.')
  need(draft.path.trim(), wetspa ? 'Choose the settings file.' : 'Choose the flood model.')
  need(
    Boolean(draft.start) === Boolean(draft.end),
    'Give both the start and the end, or leave both empty.',
  )
  need(!draft.start || !draft.end || draft.end > draft.start, 'The end must be after the start.')

  const {
    model: _model,
    routing: _routing,
    drainage_exponent: _drainage,
    parameters: _parameters,
    inflow_gauges: _gauges,
    advection: _advection,
    alpha: _alpha,
    ...options
  } = base?.options ?? {}
  if (wetspa) {
    if (draft.model) options.model = draft.model
    if (draft.routing) options.routing = draft.routing
    if (draft.drainage) options.drainage_exponent = draft.drainage
    if (draft.gauges.length) options.inflow_gauges = draft.gauges
    const parameters = parametersOf(draft.parameters, problems)
    if (Object.keys(parameters).length) options.parameters = parameters
  } else {
    if (draft.advection) options.advection = draft.advection === 'true'
    if (draft.alpha.trim()) {
      const alpha = numberOf(draft.alpha)
      need(alpha >= 0.1 && alpha <= 0.75, 'Alpha must be a number from 0.1 to 0.75.')
      options.alpha = Number.isFinite(alpha) ? alpha : null
    }
  }

  const inputs = { ...base?.inputs }
  for (const [name, path] of Object.entries(draft.tables)) {
    if (path.trim()) inputs[name] = path.trim()
    else delete inputs[name]
  }

  // Seconds, which the form does not show, stay when the time was not changed.
  const kept = (typed: string, before?: string) =>
    before && minute(before) === typed ? before : typed
  const { start, end } = draft
  const config: RunConfig = {
    format: 'rffm-run',
    schema: 1,
    solver: draft.solver,
    title: draft.title.trim().slice(0, 120),
    domain: { path: draft.path.trim(), ...(draft.crs && { crs: draft.crs }) },
    ...(start &&
      end && {
        time: { start: kept(start, base?.time?.start), end: kept(end, base?.time?.end) },
      }),
  }
  if (Object.keys(inputs).length) config.inputs = inputs
  const boundaries = wetspa ? (base?.boundaries ?? []) : boundariesOf(draft, problems)
  if (boundaries.length) config.boundaries = boundaries
  if (base?.outputs?.length) config.outputs = base.outputs
  if (Object.keys(options).length) config.options = options
  return { config, problems }
}

function parametersOf(typed: string, problems: string[]): Record<string, number> {
  const found: Record<string, number> = {}
  for (const line of typed.split('\n')) {
    if (!line.trim()) continue
    const [name = '', value = '', ...rest] = line.trim().split(/\s*[=:]\s*|\s+/)
    if (!/^[A-Za-z0-9_]{1,64}$/.test(name) || rest.length || !Number.isFinite(numberOf(value))) {
      problems.push(`“${line.trim()}” is not a parameter with a number, such as “ki 2.5”.`)
    } else if (name in found) problems.push(`The parameter ${name} is there twice.`)
    else found[name] = Number(value)
  }
  return found
}

function boundariesOf(draft: Draft, problems: string[]): NonNullable<RunConfig['boundaries']> {
  const rivers = draft.flow === 'places' ? draft.places.filter((p) => p.type === 'discharge') : []
  const levels = draft.places.filter((p) => p.type === 'water_level')
  const all: NonNullable<RunConfig['boundaries']> = []
  if (draft.flow === 'file') {
    if (draft.inflow.trim()) all.push({ type: 'inflow_file', path: draft.inflow.trim() })
    else problems.push('Choose the file with the river flow.')
  } else if (!rivers.length) problems.push('Add at least one river.')
  for (const { type, name, at, path, value } of [...rivers, ...levels]) {
    const called = name.trim() || (type === 'discharge' ? 'a river' : 'a water level')
    const place = placeOf(at)
    if (!/^[A-Za-z0-9_]{1,64}$/.test(name.trim())) {
      problems.push(`The name of ${called} can have only letters, digits and _.`)
    }
    if (place === null) problems.push(`The place of ${called} must be x and y, or one name.`)
    if (path !== null && !path.trim()) problems.push(`Choose the file of ${called}.`)
    const number = numberOf(value)
    if (path === null && !Number.isFinite(number)) problems.push(`Give the value of ${called}.`)
    if (path === null && type === 'discharge' && number < 0) {
      problems.push(`The flow of ${called} cannot be below 0.`)
    }
    all.push({
      type,
      name: name.trim(),
      at: place ?? at,
      ...(path === null
        ? { value: Number.isFinite(number) ? number : null }
        : { path: path.trim() }),
    })
  }
  return all
}

/** The form after someone chose this flood model: its gauges and its own period, where empty. */
export function withFlood(draft: Draft, path: string, flood: FloodModel | undefined): Draft {
  const next = { ...draft, path }
  if (!flood) return next
  if (!draft.start && !draft.end) {
    next.start = minute(flood.start)
    next.end = minute(flood.end)
  }
  if (!draft.places.some(({ type }) => type === 'discharge')) {
    next.places = [
      ...flood.gauges.map((gauge) => newPlace('discharge', { name: gauge, at: gauge })),
      ...draft.places,
    ]
  }
  return next
}

const UPLOADED = 'rffm-uploads/'

/** Why no linked computer can run this config now. null: one can, or the list is not there. */
export function runnerProblem(config: RunConfig, computers: Computer[] | undefined) {
  if (!computers) return null
  if (computers.length === 0) return 'No computer is linked to your account yet.'
  if (!canRun(config.solver, computers)) {
    return 'No linked computer can run this model yet. Update the runner on your computer.'
  }
  const boundaries = config.boundaries ?? []
  const newer = boundaries.some((b) => b.type !== 'inflow_file' || b.path.startsWith(UPLOADED))
  if (newer && !computers.some(({ features }) => features?.includes('uploads'))) {
    return `Uploaded files, and flow or water levels that you give yourself, need the runner ${UPLOADS_SINCE} or newer. Update the runner on your computer.`
  }
  return null
}

export const KINDS: Record<BoundaryFile['kind'], string> = {
  discharge: 'River flow at one place',
  water_level: 'Water level at one place',
  inflow_file: 'Inflow file of a WetSpa run',
}

/** Where a mistake is, for people. The first parts only name the request. */
export function placeText(loc: FieldError['loc']): string {
  const inFile = loc[1] === 'file'
  const parts = loc.slice(1).filter((part) => !['config', 'file', 'about'].includes(String(part)))
  if (inFile && typeof parts[0] === 'number')
    return [`Line ${parts[0]}`, ...parts.slice(1)].join(', ')
  return parts
    .map((part) => (typeof part === 'number' ? String(part + 1) : part.replaceAll('_', ' ')))
    .join(', ')
}

export const sizeText = (bytes: number) =>
  bytes < 1000
    ? `${bytes} bytes`
    : bytes < 1e6
      ? `${Math.round(bytes / 1000)} kB`
      : `${(bytes / 1e6).toFixed(1)} MB`
