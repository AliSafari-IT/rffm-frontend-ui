import createClient from 'openapi-fetch'
import { API_BASE_URL } from '../config'
import type { components, paths } from './api.generated'
import type { Choices } from './mapSteps'
import type {
  Analysis,
  Experiment,
  NewAnalysis,
  NewExperiment,
  NewNote,
  Note,
  Study,
  StudyChange,
  StudyDetail,
} from './studies'
import { setsPage, type Ensemble, type LowestScores, type NewEnsemble } from './ensembles'
import type { NewObservation, Observation } from './measured'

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
  /** What is older on it than the newest. An older API does not tell it. */
  updates?: ('runner' | 'wetspa')[]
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
export type RunConfig = components['schemas']['RunConfig-Input']

type Schemas = components['schemas']
/** One mistake in what was sent, and where it is. */
export type FieldError = Schemas['FieldError']
/** Scenarios and uploaded files of one study. */
export type Project = Schemas['ProjectOut']
export type ProjectChange = Schemas['ProjectChange']
/** A saved run config, which can be changed and run again. Every change is a new revision. */
export type Scenario = Schemas['ScenarioOut']
export type Revision = Schemas['RevisionOut']
export type ScenarioRun = Schemas['ScenarioRunOut']
export type BoundaryFile = Schemas['BoundaryFileOut']
export type NewBoundaryFile = Schemas['NewBoundaryFile']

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

/** What someone chose for one step of the maps. */
export type MapStepOptions = components['schemas']['MapStepOptions-Output']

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
  step: 'reading' | 'simulation' | 'writing' | 'ensemble'
  model: 'semi' | 'distributed' | null
  /** Percent of the simulation. With many parameter sets: runs of all. */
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
  /** With many parameter sets: how many. */
  parameter_sets?: number | null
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
  /** With many parameter sets: where the results are shown. */
  experiment_id?: string | null
  /** The last lines of the log. */
  log: string[]
  /** Each type of run has its own. */
  options: CalibrationOptions | InspectionOptions | MapStepOptions | RunConfig | null
  progress: CalibrationProgress | ModelRunProgress | null
  /** Of every run of the search: the minimised value and AM. null: it could not be computed. */
  scores?: [value: number | null, am: number | null][]
  /** The search can be ended now, with its best values. */
  can_stop?: boolean
  stop_requested?: boolean
}

const RUN_STEPS = ['reading', 'simulation', 'writing', 'ensemble']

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
  /** The kind of the error, such as job_not_found. docs/api.md of rffm-backend-api lists them. */
  readonly code: string | undefined
  /** Every mistake that the API found, when it lists them. */
  readonly errors: FieldError[]

  constructor(message: string, status: number, code?: string, errors: FieldError[] = []) {
    super(message)
    this.status = status
    this.code = code
    this.errors = errors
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
  // The API before 0.2.0, for a field that was not accepted: [{ msg: "Value error, the path…" }]
  const text = Array.isArray(detail) ? (detail[0] as { msg?: unknown } | undefined)?.msg : undefined
  if (typeof text !== 'string') return 'That did not work. Please try again.'
  const plain = text.replace(/^Value error, /, '')
  return `${plain.charAt(0).toUpperCase()}${plain.slice(1)}.`
}

function failure(status: number, data: unknown) {
  // Without an API, the web server can answer with the page itself: that is not JSON.
  if (typeof data !== 'object' || data === null) return new ApiError(OFFLINE, 0)
  const { code, errors } = data as { code?: unknown; errors?: unknown }
  const text = status >= 500 ? OFFLINE : reason(data)
  return new ApiError(
    text,
    status,
    typeof code === 'string' ? code : undefined,
    Array.isArray(errors) ? (errors as FieldError[]) : [],
  )
}

/** The paths of the generated client, without the /api that API_BASE_URL already has. */
type Routes = {
  [Path in keyof paths as Path extends `/api${infer Rest}` ? Rest : never]: paths[Path]
}

const client = createClient<Routes>({
  baseUrl: new URL(API_BASE_URL, window.location.origin).href,
  credentials: 'same-origin',
  // Looked up for each request, so that the tests can replace it.
  fetch: (request) => globalThis.fetch(request),
})

/** The data of an answer, or an ApiError with a text for people. */
async function answer<T>(request: Promise<{ data?: T; error?: unknown; response: Response }>) {
  let result: Awaited<typeof request>
  try {
    result = await request
  } catch {
    throw new ApiError(OFFLINE, 0)
  }
  if (!result.response.ok) throw failure(result.response.status, result.error)
  return result.data as T
}

/** For the sign-in service, which openapi.yaml does not describe. */
async function callAccess<T>(path: string, body: unknown): Promise<T> {
  let response: Response
  let data: unknown
  try {
    response = await fetch(`${API_BASE_URL}/auth/access${path}`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    data = await response.json()
  } catch {
    throw new ApiError(OFFLINE, 0)
  }
  if (!response.ok) throw failure(response.status, data)
  return data as T
}

const job = (id: string) => ({ params: { path: { job_id: id } } })

type JobDetail = components['schemas']['JobDetail']
type Vague = 'progress' | 'scores'

/**
 * The generated types cannot say all of a run: that each score is a pair, and which steps belong to
 * which progress. Only those two are taken from the types here. The rest is still compared.
 */
const runAnswer = (
  request: Promise<{ data?: JobDetail; error?: unknown; response: Response }>,
): Promise<ModelRunDetail> =>
  answer(request) as Promise<Omit<JobDetail, Vague> & Pick<ModelRunDetail, Vague>>

type NewJob = paths['/api/jobs']['post']['requestBody']['content']['application/json']
const start = (body: NewJob) => runAnswer(client.POST('/jobs', { body }))

const CHECKS_PAGE = 100

const byProject = (id: string) => ({ path: { project_id: id } })
const byScenario = (id: string) => ({ path: { scenario_id: id } })
const byStudy = (id: string) => ({ path: { study_id: id } })
const byExperiment = (id: string) => ({ path: { experiment_id: id } })
const byFile = (id: string) => ({ path: { file_id: id } })

/** Every page of a list. */
async function everything<T>(
  load: (page: { after?: string; limit: number }) => Promise<{ items: T[]; next: string | null }>,
): Promise<T[]> {
  const all: T[] = []
  let after: string | undefined
  do {
    const { items, next } = await load({ after, limit: 100 })
    all.push(...items)
    after = next ?? undefined
  } while (after)
  return all
}

/** How many runs of a scenario its page shows. */
export const SCENARIO_RUNS = 50

export const api = {
  me: (): Promise<User> => answer(client.GET('/me')),
  users: (): Promise<Person[]> => answer(client.GET('/users')),
  /** `emailMe` in the answer: whether the wish was saved. Older versions of the API do not tell it. */
  askForAccess: (message: string, emailMe: boolean) =>
    callAccess<{ status: AccessStatus; emailMe?: boolean }>('/request', { message, emailMe }),
  /** `from` is the status on the screen: the change is refused when it is no longer that one. */
  setAccess: (userId: string, from: AccessStatus, to: AccessStatus) =>
    callAccess<{ status: AccessStatus }>('/admin/status', { userId, to, expected: from }),
  programs: (): Promise<Program[]> => answer(client.GET('/programs')),
  acceptLicence: (sha256: string) => answer(client.POST('/programs/licence', { body: { sha256 } })),
  putProgram: (file: File): Promise<Program[]> =>
    answer(
      client.PUT('/programs', {
        // The description can only say "binary" for a file, which becomes a text here.
        body: file as unknown as string,
        bodySerializer: (body) => body,
        headers: { 'Content-Type': 'application/gzip' },
      }),
    ),
  removeProgram: (platform: Program['platform']) =>
    answer(client.DELETE('/programs/{platform}', { params: { path: { platform } } })),
  computers: (): Promise<Computer[]> => answer(client.GET('/runners')),
  linkComputer: (name: string): Promise<Computer & { token: string }> =>
    answer(client.POST('/runners', { body: { name } })),
  runs: (page: number): Promise<ModelRun[]> =>
    answer(
      client.GET('/jobs', {
        params: {
          query: { limit: RUNS_PER_PAGE, offset: page * RUNS_PER_PAGE, map_steps: false },
        },
      }),
    ),
  run: (id: string) => runAnswer(client.GET('/jobs/{job_id}', job(id))),
  startRun: (configPath: string) => start({ type: 'run_package', config_path: configPath }),
  models: (): Promise<Model[]> => answer(client.GET('/models')),
  startModel: (config: RunConfig) => start({ type: 'run_model', config }),
  startCalibration: (configPath: string, options: Partial<CalibrationOptions>) =>
    start({
      type: 'calibrate_basin',
      config_path: configPath,
      // The setup page keeps the names as text. The API refuses one that it does not know.
      options: options as components['schemas']['CalibrationOptions-Input'],
    }),
  /** The checks of the input data of this person, the newest first. */
  /** All of them, so that many checks of one basin do not hide another basin. */
  checks: async () => {
    const all: ModelRun[] = []
    let page: ModelRun[]
    do {
      page = await answer(
        client.GET('/jobs', {
          params: {
            query: {
              type: 'inspection',
              mine: true,
              limit: CHECKS_PAGE,
              offset: all.length || undefined,
            },
          },
        }),
      )
      all.push(...page)
    } while (page.length === CHECKS_PAGE)
    return all
  },
  startCheck: (configPath: string, options: InspectionOptions) =>
    start({ type: 'inspection', config_path: configPath, options }),
  /** The steps of one map project, the newest first. */
  mapSteps: (configPath: string): Promise<ModelRun[]> =>
    answer(
      client.GET('/jobs', {
        params: { query: { type: 'map_step', mine: true, limit: 100, config_path: configPath } },
      }),
    ),
  /** `set` are options to change; `maps` exist already, and are shown as well. */
  startMapStep: (configPath: string, step: string, set: Choices = {}, maps: string[] = []) =>
    start({ type: 'map_step', config_path: configPath, options: { step, set, maps } }),
  projects: (archived: boolean, mine: boolean): Promise<Project[]> =>
    everything((page) =>
      answer(client.GET('/projects', { params: { query: { ...page, archived, mine } } })),
    ),
  /** With the version of what is on the screen, for `changeProject`. */
  project: async (id: string): Promise<{ project: Project; version: string | null }> => {
    const request = client.GET('/projects/{project_id}', { params: byProject(id) })
    const project = await answer(request)
    return { project, version: (await request).response.headers.get('ETag') }
  },
  createProject: (title: string, description: string): Promise<Project> =>
    answer(client.POST('/projects', { body: { title, description: description || null } })),
  changeProject: (id: string, version: string | null, body: ProjectChange): Promise<Project> =>
    answer(
      client.PATCH('/projects/{project_id}', {
        params: { ...byProject(id), header: { 'If-Match': version ?? undefined } },
        body,
        headers: { 'Content-Type': 'application/merge-patch+json' },
      }),
    ),
  deleteProject: (id: string) =>
    answer(client.DELETE('/projects/{project_id}', { params: byProject(id) })),
  scenarios: (projectId: string, archived: boolean): Promise<Scenario[]> =>
    everything((page) =>
      answer(
        client.GET('/projects/{project_id}/scenarios', {
          params: { ...byProject(projectId), query: { ...page, archived } },
        }),
      ),
    ),
  createScenario: (projectId: string, title: string, config: RunConfig): Promise<Scenario> =>
    answer(
      client.POST('/projects/{project_id}/scenarios', {
        params: byProject(projectId),
        body: { title, config },
      }),
    ),
  /** The mistakes that the API finds without the files. */
  checkConfig: async (config: RunConfig): Promise<FieldError[]> =>
    (await answer(client.POST('/scenarios/validate', { body: { config } }))).problems,
  scenario: (id: string) =>
    answer(client.GET('/scenarios/{scenario_id}', { params: byScenario(id) })),
  changeScenario: (id: string, body: { title?: string; archived?: boolean }): Promise<Scenario> =>
    answer(
      client.PATCH('/scenarios/{scenario_id}', {
        params: byScenario(id),
        body,
        headers: { 'Content-Type': 'application/merge-patch+json' },
      }),
    ),
  deleteScenario: (id: string) =>
    answer(client.DELETE('/scenarios/{scenario_id}', { params: byScenario(id) })),
  revisions: (id: string): Promise<Revision[]> =>
    everything((page) =>
      answer(
        client.GET('/scenarios/{scenario_id}/revisions', {
          params: { ...byScenario(id), query: page },
        }),
      ),
    ),
  revision: (id: string, revision: number): Promise<Revision> =>
    answer(
      client.GET('/scenarios/{scenario_id}/revisions/{revision}', {
        params: { path: { scenario_id: id, revision } },
      }),
    ),
  /** `basedOn` is the latest revision on the screen: refused when there is a newer one. */
  addRevision: (id: string, basedOn: number, note: string, config: RunConfig): Promise<Revision> =>
    answer(
      client.POST('/scenarios/{scenario_id}/revisions', {
        params: byScenario(id),
        body: { based_on: basedOn, note: note || null, config },
      }),
    ),
  copyScenario: (id: string, title: string, revision: number): Promise<Scenario> =>
    answer(
      client.POST('/scenarios/{scenario_id}/clone', {
        params: byScenario(id),
        body: { title, revision },
      }),
    ),
  /** The same `key` again gives the run that it started before. */
  runScenario: (id: string, revision: number, key: string): Promise<ScenarioRun> =>
    answer(
      client.POST('/scenarios/{scenario_id}/runs', {
        params: { ...byScenario(id), header: { 'Idempotency-Key': key } },
        body: { revision },
      }),
    ),
  /** The newest ones. */
  scenarioRuns: async (id: string): Promise<ScenarioRun[]> =>
    (
      await answer(
        client.GET('/scenarios/{scenario_id}/runs', {
          params: { ...byScenario(id), query: { limit: SCENARIO_RUNS } },
        }),
      )
    ).items,
  boundaryFiles: (projectId: string): Promise<BoundaryFile[]> =>
    everything((page) =>
      answer(
        client.GET('/projects/{project_id}/boundary-files', {
          params: { ...byProject(projectId), query: page },
        }),
      ),
    ),
  uploadBoundaryFile: (
    projectId: string,
    about: NewBoundaryFile,
    file: File,
  ): Promise<BoundaryFile> =>
    answer(
      client.POST('/projects/{project_id}/boundary-files', {
        params: byProject(projectId),
        // The description can only say "binary" for a file, which becomes a text here.
        body: { about, file: file as unknown as string },
        bodySerializer: () => {
          const form = new FormData()
          form.append('about', JSON.stringify(about))
          form.append('file', file)
          return form
        },
      }),
    ),
  deleteBoundaryFile: (id: string) =>
    answer(client.DELETE('/boundary-files/{file_id}', { params: byFile(id) })),
  studies: (projectId: string, archived: boolean): Promise<Study[]> =>
    everything((page) =>
      answer(
        client.GET('/projects/{project_id}/studies', {
          params: { ...byProject(projectId), query: { ...page, archived } },
        }),
      ),
    ),
  createStudy: (projectId: string, title: string, question: string): Promise<Study> =>
    answer(
      client.POST('/projects/{project_id}/studies', {
        params: byProject(projectId),
        body: { title, question },
      }),
    ),
  study: (id: string): Promise<StudyDetail> =>
    answer(client.GET('/studies/{study_id}', { params: byStudy(id) })),
  changeStudy: (id: string, body: StudyChange): Promise<Study> =>
    answer(
      client.PATCH('/studies/{study_id}', {
        params: byStudy(id),
        body,
        headers: { 'Content-Type': 'application/merge-patch+json' },
      }),
    ),
  deleteStudy: (id: string) =>
    answer(client.DELETE('/studies/{study_id}', { params: byStudy(id) })),
  addNote: (studyId: string, body: NewNote): Promise<Note> =>
    answer(client.POST('/studies/{study_id}/notes', { params: byStudy(studyId), body })),
  withdrawNote: (studyId: string, noteId: string): Promise<Note> =>
    answer(
      client.POST('/studies/{study_id}/notes/{note_id}/withdraw', {
        params: { path: { study_id: studyId, note_id: noteId } },
      }),
    ),
  createExperiment: (studyId: string, body: NewExperiment): Promise<Experiment> =>
    answer(client.POST('/studies/{study_id}/experiments', { params: byStudy(studyId), body })),
  experiment: (id: string): Promise<Experiment> =>
    answer(client.GET('/experiments/{experiment_id}', { params: byExperiment(id) })),
  /** Starts what has no finished or running run yet, so asking twice does no harm. */
  runExperiment: (id: string): Promise<Experiment> =>
    answer(client.POST('/experiments/{experiment_id}/runs', { params: byExperiment(id) })),
  analyse: (id: string, body: NewAnalysis): Promise<Analysis> =>
    answer(
      client.POST('/experiments/{experiment_id}/analyses', { params: byExperiment(id), body }),
    ),
  startEnsemble: (id: string, body: NewEnsemble): Promise<Ensemble> =>
    answer(
      client.POST('/experiments/{experiment_id}/ensembles', { params: byExperiment(id), body }),
    ),
  ensemble: (id: string, jobId: string, query: LowestScores): Promise<Ensemble> =>
    answer(
      client.GET('/experiments/{experiment_id}/ensembles/{job_id}', {
        params: { path: { experiment_id: id, job_id: jobId }, query },
      }),
    ),
  addObservation: (id: string, body: NewObservation): Promise<Observation> =>
    answer(
      client.POST('/experiments/{experiment_id}/observations', { params: byExperiment(id), body }),
    ),
  removeObservation: (id: string, observationId: string) =>
    answer(
      client.DELETE('/experiments/{experiment_id}/observations/{observation_id}', {
        params: { path: { experiment_id: id, observation_id: observationId } },
      }),
    ),
  analysis: (id: string): Promise<Analysis> =>
    answer(client.GET('/analyses/{analysis_id}', { params: { path: { analysis_id: id } } })),
  /** The finished calibrations of one basin, the newest first. */
  calibrationsOf: async (configPath: string): Promise<ModelRun[]> =>
    (
      await answer(
        client.GET('/jobs', {
          params: {
            query: { type: 'calibrate_basin', mine: true, limit: 100, config_path: configPath },
          },
        }),
      )
    ).filter((run) => run.status === 'succeeded'),
  stopSearch: (id: string) => runAnswer(client.POST('/jobs/{job_id}/stop', job(id))),
  cancelRun: (id: string) => runAnswer(client.POST('/jobs/{job_id}/cancel', job(id))),
  /** The page that opens the file checks what is in it. */
  runResults: (id: string): Promise<unknown> =>
    answer(client.GET('/jobs/{job_id}/results', job(id))),
  unlinkComputer: (id: string) =>
    answer(client.DELETE('/runners/{runner_id}', { params: { path: { runner_id: id } } })),
}

export const isAdmin = (user: User) => user.roles.includes('admin')
export const isModeler = (user: User) => user.roles.includes('modeler')

export const resultsUrl = (id: string) => `${API_BASE_URL}/jobs/${encodeURIComponent(id)}/results`

export const analysisFileUrl = (id: string, name: string) =>
  `${API_BASE_URL}/analyses/${encodeURIComponent(id)}/files/${name}`

/** With the same lowest scores as the page. */
export const ensembleFileUrl = (id: string, jobId: string, name: string, lowest: LowestScores) => {
  const query = new URLSearchParams(
    Object.entries(lowest).map(([key, value]) => [key, String(value)]),
  ).toString()
  const path = `experiments/${encodeURIComponent(id)}/ensembles/${encodeURIComponent(jobId)}`
  return `${API_BASE_URL}/${path}/files/${name}${query && `?${query}`}`
}

export const boundaryFileUrl = (id: string) =>
  `${API_BASE_URL}/boundary-files/${encodeURIComponent(id)}/content`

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

/** A model that this page does not know yet has only its id. */
export const solverName = (id: string) => ({ wetspa: 'WetSpa', sfincs: 'SFINCS' })[id] ?? id

export const modelName = (run: ModelRun) => solverName(run.solver ?? 'wetspa')

/** Its results are a flood map, and not river flow over time. */
export const isFloodRun = (run: ModelRun) => run.type === 'run_model' && run.solver === 'sfincs'

/** The page with the results of a finished model run. */
export const resultsPage = (run: ModelRun | ModelRunDetail) =>
  'experiment_id' in run && run.experiment_id
    ? setsPage(run.experiment_id, run.id)
    : `${isFloodRun(run) ? '/map' : '/explorer'}?run=${encodeURIComponent(run.id)}`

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
