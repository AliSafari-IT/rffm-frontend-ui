import { API_BASE_URL } from '../config'
import type { Choices } from './mapSteps'

/** Of the access to model runs. An admin approves it. */
export type AccessStatus = 'none' | 'pending' | 'approved' | 'rejected' | 'suspended' | 'revoked'

export interface User {
  id: string
  email: string
  /** "modeler" is there when the account is approved. */
  roles: string[]
  /** Older versions of the API do not tell it. */
  status?: AccessStatus
}

/** Someone in the list of an admin. */
export interface Person extends User {
  /** What they wrote when they asked for access. */
  message?: string | null
}

/** A settings file that the runner found in its folder. */
export interface SettingsFile {
  path: string
  title: string | null
  kind: 'basin' | 'scenario' | 'calibrated'
  /** The settings file of the basin that a scenario or a calibration is of. */
  basin: string | null
  /** Endings such as _2, of a second set of tables. */
  second_tables: string[]
  /** Why it cannot be used. */
  problem: string | null
}

/** A folder with a flood model that the runner found. */
export interface FloodModel {
  path: string
  title: string | null
  crs: string | null
  /** The period that the model names itself. Times have no zone: they follow the input data. */
  start: string | null
  end: string | null
  /** The gauges of the hydrological model whose flow it takes. Empty: it does not tell. */
  gauges: string[]
  problem: string | null
}

/** A file with river flow for a flood model, made by a run of WetSpa. */
export interface InflowFile {
  path: string
  title: string | null
  crs: string
  start: string
  end: string
  gauges: string[]
}

export interface Computer {
  id: string
  name: string
  created_at: string
  last_seen_at: string | null
  /** Of the runner. Older runners do not tell it. */
  version?: string | null
  /** What its runner can do besides model runs, such as map_steps. */
  features?: string[]
  /** Empty when the runner is older or may not share the list. */
  basins?: {
    settings: SettingsFile[]
    truncated: boolean
    /** Only from a runner that can run a flood model. */
    flood_models?: FloodModel[]
    /** The newest first. */
    inflows?: InflowFile[]
  } | null
  /** When the runner sent that list. */
  basins_at?: string | null
  /** The map projects in its folder, and folders with maps that can become one. */
  projects?: MapProjects | null
  projects_at?: string | null
}

export interface MapProjects {
  projects: {
    path: string
    title: string | null
    problem: string | null
    /** Steps that are done, of all steps. */
    done: number
    steps: number
  }[]
  folders: { path: string; files: string[] }[]
}

export type RunStatus = 'queued' | 'running' | 'succeeded' | 'failed' | 'cancelled'

export type JobType = 'run_model' | 'run_package' | 'calibrate_basin' | 'inspection' | 'map_step'

/** A ready-to-run WetSpa that approved people can download. */
export interface Program {
  platform: 'linux-x86_64' | 'windows-x86_64'
  version: string
  /** In bytes. */
  size: number
  uploaded_at: string
  licence: string
  /** Names the text of the licence, to accept it. */
  licence_sha256: string
  /** null: this person did not accept this licence yet. */
  accepted_at: string | null
}

/** A model of the platform, for the model selector. */
export interface Model {
  id: string
  name: string
  type: 'hydrological' | 'hydraulic'
  version: string
  description: string
}

/** What a run is, for any model. rffm-simulation-engine describes all of it. */
export interface RunConfig {
  format: 'rffm-run'
  schema: 1
  /** The id of the model. */
  solver: string
  title: string
  /** What the model starts from: the settings file of the basin, or the folder of a flood model. */
  domain: { path: string; crs?: string | null }
  boundaries?: { type: 'inflow_file'; path: string }[]
  time?: { start: string; end: string } | null
  /** Settings that only this model has. */
  options?: Record<string, unknown>
}

/** What a modeler chooses for a calibration. The names are those of the API. */
export interface CalibrationOptions {
  method: string
  objective: string
  /** Model runs for the calibration; 0 for a sensitivity analysis only. */
  budget: number
  trajectories: number
  warmup_days: number
  validation_suffix: string | null
  distributed: boolean
  /** The setup page sends these. Older calibrations do not have them. */
  calibration?: DatePeriod | null
  validation?: DatePeriod | null
  params?: string[] | null
  ranges?: Record<string, { lower: number; upper: number }> | null
  seed?: number | null
  fingerprint?: string | null
}

/** Both days are included. */
export interface DatePeriod {
  start: string
  end: string
}

export interface InspectionOptions {
  validation_suffix: string | null
}

export interface CalibrationProgress {
  step: 'reference' | 'sensitivity' | 'calibration' | 'validation'
  model: 'semi' | 'distributed' | null
  /** Model runs of this step. */
  done: number
  total: number
  /** Of the best run so far; the value is minimised. */
  objective_value: number | null
  am: number | null
  /* The following is only there when the runner is new enough and has something to tell. */
  /** With a Box-Cox objective: earlier scores do not compare with those from here on. */
  scores_from?: number | null
  best_parameters?: Record<string, number> | null
  sensitivity?: { name: string; am: number | null }[] | null
  /** Only when the modeler shares monthly values; for the calibration years. */
  monthly?: MonthlyFlow | null
  /** Alerts, such as trial runs with impossible flow. */
  warnings?: string[] | null
}

/** How far a single model run is. */
export interface ModelRunProgress {
  step: 'reading' | 'simulation' | 'writing'
  model: 'semi' | 'distributed' | null
  /** Percent of the simulation. */
  done: number
  total: number
  seconds_left?: number | null
  /** Alerts, such as parameter values outside their usual range. */
  warnings?: string[] | null
}

export interface MonthlyFlow {
  months: string[]
  observed_m3s: (number | null)[]
  simulated_m3s: (number | null)[]
}

export interface ModelRun {
  id: string
  type: JobType
  owner_id: string | null
  config_path: string
  /** Of a map step, such as flowdir. */
  step?: string | null
  /** The model, when the run names one. Older runs do not, and are WetSpa runs. */
  solver?: string | null
  status: RunStatus
  attempts: number
  /** The computer that runs it, or ran it last. */
  runner: string | null
  error: string | null
  created_at: string
  started_at: string | null
  finished_at: string | null
  /** It waits, because the runner on every linked computer is too old for it. */
  needs_newer_runner?: boolean
}

export interface ModelRunDetail extends ModelRun {
  /** The last lines of the log. */
  log: string[]
  /** Only for a calibration. A check of the input data has other options. */
  options: CalibrationOptions | InspectionOptions | RunConfig | null
  progress: CalibrationProgress | ModelRunProgress | null
  /** Of every run of the search: the minimised value and AM. null: it could not be computed. */
  scores?: [value: number | null, am: number | null][]
  /** The search can be ended now, with its best values. */
  can_stop?: boolean
  stop_requested?: boolean
}

const RUN_STEPS = ['reading', 'simulation', 'writing']

/** null while a calibration has not told anything, and for other runs. */
export const searchProgress = ({ progress }: ModelRunDetail) =>
  progress && !RUN_STEPS.includes(progress.step) ? (progress as CalibrationProgress) : null

/** null while a model run has not told anything, and for other runs. */
export const modelRunProgress = ({ progress }: ModelRunDetail) =>
  progress && RUN_STEPS.includes(progress.step) ? (progress as ModelRunProgress) : null

export const RUNS_PER_PAGE = 50

export const OFFLINE = 'The RFFM server is not available right now. Please try again later.'

export class ApiError extends Error {
  /** The HTTP status, or 0 when there was no usable answer. */
  readonly status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

/** Errors of the routes for access, which answer with a code. */
const ACCESS_ERRORS: Record<string, string> = {
  own_account: 'You cannot change your own access.',
  status_changed: 'Another admin already changed this account. The list is up to date again.',
  access_denied: 'You are not allowed to do this.',
}

/** The text of an error answer of the API. */
function reason(data: unknown): string {
  const code = (data as { error?: unknown } | null)?.error
  const known = typeof code === 'string' ? ACCESS_ERRORS[code] : undefined
  if (known) return known
  const detail = (data as { detail?: unknown } | null)?.detail
  if (typeof detail === 'string') return detail
  // A field that was not accepted: [{ msg: "Value error, the path must be relative…" }]
  const text = Array.isArray(detail) ? (detail[0] as { msg?: unknown } | undefined)?.msg : undefined
  if (typeof text !== 'string') return 'That did not work. Please try again.'
  const plain = text.replace(/^Value error, /, '')
  return `${plain.charAt(0).toUpperCase()}${plain.slice(1)}.`
}

async function call<T>(method: string, path: string, body?: unknown): Promise<T> {
  let response: Response
  let data: unknown
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      credentials: 'same-origin',
      headers:
        body === undefined
          ? {}
          : { 'Content-Type': body instanceof Blob ? 'application/gzip' : 'application/json' },
      body: body === undefined ? undefined : body instanceof Blob ? body : JSON.stringify(body),
    })
    // Without an API, the web server can answer with the page itself: that is not JSON.
    data = response.status === 204 ? undefined : await response.json()
  } catch {
    throw new ApiError(OFFLINE, 0)
  }
  if (!response.ok) {
    throw new ApiError(response.status >= 500 ? OFFLINE : reason(data), response.status)
  }
  return data as T
}

const CHECKS_PAGE = 100

export const api = {
  me: () => call<User>('GET', '/me'),
  users: () => call<Person[]>('GET', '/users'),
  /** `emailMe` in the answer: whether the wish was saved. Older versions of the API do not tell it. */
  askForAccess: (message: string, emailMe: boolean) =>
    call<{ status: AccessStatus; emailMe?: boolean }>('POST', '/auth/access/request', {
      message,
      emailMe,
    }),
  /** `from` is the status on the screen: the change is refused when it is no longer that one. */
  setAccess: (userId: string, from: AccessStatus, to: AccessStatus) =>
    call<{ status: AccessStatus }>('POST', '/auth/access/admin/status', {
      userId,
      to,
      expected: from,
    }),
  programs: () => call<Program[]>('GET', '/programs'),
  acceptLicence: (sha256: string) => call<void>('POST', '/programs/licence', { sha256 }),
  putProgram: (file: File) => call<Program[]>('PUT', '/programs', file),
  removeProgram: (platform: Program['platform']) => call<void>('DELETE', `/programs/${platform}`),
  computers: () => call<Computer[]>('GET', '/runners'),
  linkComputer: (name: string) => call<Computer & { token: string }>('POST', '/runners', { name }),
  runs: (page: number) =>
    call<ModelRun[]>(
      'GET',
      `/jobs?limit=${RUNS_PER_PAGE}&offset=${page * RUNS_PER_PAGE}&map_steps=false`,
    ),
  run: (id: string) => call<ModelRunDetail>('GET', `/jobs/${encodeURIComponent(id)}`),
  startRun: (configPath: string) =>
    call<ModelRunDetail>('POST', '/jobs', { type: 'run_package', config_path: configPath }),
  models: () => call<Model[]>('GET', '/models'),
  startModel: (config: RunConfig) =>
    call<ModelRunDetail>('POST', '/jobs', { type: 'run_model', config }),
  startCalibration: (configPath: string, options: Partial<CalibrationOptions>) =>
    call<ModelRunDetail>('POST', '/jobs', {
      type: 'calibrate_basin',
      config_path: configPath,
      options,
    }),
  /** The checks of the input data of this person, the newest first. */
  /** All of them, so that many checks of one basin do not hide another basin. */
  checks: async () => {
    const all: ModelRun[] = []
    let page: ModelRun[]
    do {
      const offset = all.length ? `&offset=${all.length}` : ''
      page = await call('GET', `/jobs?type=inspection&mine=true&limit=${CHECKS_PAGE}${offset}`)
      all.push(...page)
    } while (page.length === CHECKS_PAGE)
    return all
  },
  startCheck: (configPath: string, options: InspectionOptions) =>
    call<ModelRunDetail>('POST', '/jobs', {
      type: 'inspection',
      config_path: configPath,
      options,
    }),
  /** The steps of one map project, the newest first. */
  mapSteps: (configPath: string) =>
    call<ModelRun[]>(
      'GET',
      `/jobs?type=map_step&mine=true&limit=100&config_path=${encodeURIComponent(configPath)}`,
    ),
  /** `set` are options to change; `maps` exist already, and are shown as well. */
  startMapStep: (configPath: string, step: string, set: Choices = {}, maps: string[] = []) =>
    call<ModelRunDetail>('POST', '/jobs', {
      type: 'map_step',
      config_path: configPath,
      options: { step, set, maps },
    }),
  stopSearch: (id: string) => call<ModelRunDetail>('POST', `/jobs/${encodeURIComponent(id)}/stop`),
  cancelRun: (id: string) => call<ModelRunDetail>('POST', `/jobs/${encodeURIComponent(id)}/cancel`),
  runResults: (id: string) => call<unknown>('GET', `/jobs/${encodeURIComponent(id)}/results`),
  unlinkComputer: (id: string) => call<void>('DELETE', `/runners/${id}`),
}

export const isAdmin = (user: User) => user.roles.includes('admin')
export const isModeler = (user: User) => user.roles.includes('modeler')

export const resultsUrl = (id: string) => `${API_BASE_URL}/jobs/${encodeURIComponent(id)}/results`

export const programUrl = (platform: Program['platform']) => `${API_BASE_URL}/programs/${platform}`

export const RUN_TYPES: Record<JobType, string> = {
  run_model: 'Model run',
  run_package: 'Model run',
  calibrate_basin: 'Calibration',
  inspection: 'Check of the input data',
  map_step: 'Map step',
}

/** One run of a model, and not a calibration, a check or a map step. */
export const isModelRun = (run: ModelRun) => run.type === 'run_model' || run.type === 'run_package'

/** The model of a run. A model that this page does not know yet has only its id. */
export const modelName = (run: ModelRun) => {
  const id = run.solver ?? 'wetspa'
  return { wetspa: 'WetSpa', sfincs: 'SFINCS' }[id] ?? id
}

/** Its results are a flood map, and not river flow over time. */
export const isFloodRun = (run: ModelRun) => run.type === 'run_model' && run.solver === 'sfincs'

/** The page with the results of a finished model run. */
export const resultsPage = (run: ModelRun) =>
  `${isFloodRun(run) ? '/map' : '/explorer'}?run=${encodeURIComponent(run.id)}`

export const calibrationOptions = (run: ModelRunDetail) =>
  run.type === 'calibrate_basin' ? (run.options as CalibrationOptions | null) : null

export const isActive = (run: ModelRun) => run.status === 'queued' || run.status === 'running'

/** The folder of the model, which people know better than the name of its settings file. */
export const folderOf = (path: string) => path.split('/').slice(0, -1).join('/') || path
export const modelFolder = (run: ModelRun) =>
  isFloodRun(run) ? run.config_path : folderOf(run.config_path)

/** Its runner has the map tool. */
export const canMakeMaps = (computer: Computer) => computer.features?.includes('map_steps') ?? false

/** The page that prepares the maps of a project. */
export const projectLink = (path: string, step = '') =>
  `/prepare?project=${encodeURIComponent(path)}${step && `&step=${step}`}`
