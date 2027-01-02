import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { ModelersOnly } from '../components/ModelersOnly'
import { MapToolForExperiments, MapToolNeeded } from '../components/prepare/MapToolNeeded'
import { MapView } from '../components/prepare/MapView'
import { Failure } from '../components/prepare/ProjectSteps'
import { StepTables } from '../components/prepare/StepTables'
import { BaselineChoice, type Baseline } from '../components/study/BaselineChoice'
import { AtWork } from '../components/study/AtWork'
import { At } from '../components/study/Guided'
import { LandCoverChange } from '../components/study/LandCoverChange'
import { NewLandCover } from '../components/study/NewLandCover'
import { NewWeather } from '../components/study/NewWeather'
import { PointChoice } from '../components/study/PointChoice'
import { WeatherChange } from '../components/study/WeatherChange'
import { WeatherNow } from '../components/study/WeatherNow'
import {
  api,
  canMakeMaps,
  folderOf,
  isActive,
  projectLink,
  type Computer,
  type User,
} from '../data/api'
import { useDraft } from '../data/draft'
import { leadTo } from '../data/leadTo'
import type { Choices, MapStepResult } from '../data/mapSteps'
import {
  className,
  type Experiment,
  type LandCover,
  type Places,
  type Point,
} from '../data/studies'
import { useAction } from '../data/useAction'
import { useLinked } from '../data/useBasins'
import { useMapProject } from '../data/useMapProject'
import { once, usePolling } from '../data/usePolling'
import type { Climate, WeatherSeries } from '../data/weather'

const PLACES = 'landcover_places'
const MAKE = 'landcover'
const SERIES = 'climate_series'
const WEATHER = 'climate'
const JOBS = [PLACES, MAKE, SERIES, WEATHER]
/** An experiment has at most this many besides the baseline. */
const MOST = 10
/** Older ones are still on the computer. The same choices again give them back. */
const SHOWN = 20

const STEPS = [
  { id: 'model', name: 'The model' },
  { id: 'change', name: 'What changes' },
  { id: 'places', name: 'Where to compare' },
  { id: 'start', name: 'Check and start' },
] as const
type StepId = (typeof STEPS)[number]['id']

/** Design an experiment, one question at a time, and start its runs. */
export function NewExperimentPage() {
  const { id = '' } = useParams()
  const [search] = useSearchParams()
  const copy = search.get('copy') ?? ''
  return (
    <ModelersOnly title="New experiment">
      {(user) => (
        <>
          <p>
            <Link to={`/studies/${id}`}>Back to the study</Link>
          </p>
          {copy ? (
            <Copied key={copy} copy={copy} studyId={id} user={user} />
          ) : (
            <Design studyId={id} user={user} />
          )}
        </>
      )}
    </ModelersOnly>
  )
}

/** Begins with the choices of an experiment that was saved before. */
function Copied({ copy, ...rest }: { copy: string; studyId: string; user: User }) {
  const load = useCallback(() => api.experiment(copy), [copy])
  const { data, error } = usePolling(load, once)
  if (!data) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  return <Design {...rest} from={data} />
}

function useStep() {
  const [search, setSearch] = useSearchParams()
  const step = STEPS.find(({ id }) => id === search.get('step'))?.id ?? 'model'
  const go = (to: StepId) => {
    setSearch((before) => {
      before.set('step', to)
      return before
    })
    window.scrollTo?.({ top: 0 })
  }
  return { step, go }
}

/** The steps above the page. A step whose turn has not come cannot be opened. */
function StepList(props: {
  step: StepId
  done: Partial<Record<StepId, boolean>>
  open: boolean
  onGo: (step: StepId) => void
}) {
  const { step, done, open, onGo } = props
  return (
    <nav aria-label="Steps" className="steps">
      <ol>
        {STEPS.map(({ id, name }, i) => (
          <li key={id}>
            <button
              type="button"
              aria-current={id === step ? 'step' : undefined}
              disabled={!open && id !== 'model'}
              onClick={() => onGo(id)}
            >
              {i + 1}. {name} {done[id] && <small className="done">Done</small>}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  )
}

function Design({ studyId, user, from }: { studyId: string; user: User; from?: Experiment }) {
  const [search, setSearch] = useSearchParams()
  const { go } = useStep()
  const { computers, error } = useLinked()
  if (!computers) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  const projects = computers
    .filter(canMakeMaps)
    .flatMap((computer) => computer.projects?.projects ?? [])
    .filter((project) => !project.problem)
  const same =
    from && projects.find(({ path }) => from.config_path.startsWith(`${folderOf(path)}/`))
  const path = search.get('maps') ?? same?.path ?? (projects.length === 1 ? projects[0]!.path : '')
  const project =
    projects.length === 0 && !path ? (
      <>
        <p>
          An experiment changes the maps of your model, so these must be made first. Nothing is
          ready on a computer that is linked to your account.
        </p>
        {computers.some((computer) => computer.projects) ? (
          <Link className="button primary" to="/prepare">
            Prepare the maps of a basin
          </Link>
        ) : (
          <MapToolNeeded computers={computers} />
        )}
      </>
    ) : (
      <div className="start-form">
        <label>
          Basin
          <select
            value={path}
            onChange={({ target }) =>
              setSearch((before) => {
                before.set('maps', target.value)
                before.delete('step')
                return before
              })
            }
          >
            {!projects.some((each) => each.path === path) && (
              <option value={path}>{path || 'Choose'}</option>
            )}
            {projects.map((each) => (
              <option key={each.path} value={each.path}>
                {each.title ?? folderOf(each.path)}
              </option>
            ))}
          </select>
        </label>
      </div>
    )
  return (
    <div className="setup">
      {path ? (
        <Basin key={path} {...{ path, studyId, user, computers, project, from }} />
      ) : (
        <>
          <StepList step="model" done={{}} open={false} onGo={go} />
          <div className="setup-main">
            <h2>Which basin?</h2>
            {project}
          </div>
        </>
      )}
    </div>
  )
}

interface Alternative {
  jobId: string
  cover: LandCover
}
interface OtherWeather {
  jobId: string
  climate: Climate
}
type Made = Alternative | OtherWeather
const nameOf = (each: Made) => ('cover' in each ? each.cover.name : each.climate.name)
const identityOf = (each: Made) => ('cover' in each ? each.cover.identity : each.climate.identity)

function Basin(props: {
  path: string
  studyId: string
  user: User
  computers: Computer[]
  /** The choice of the basin. */
  project: ReactNode
  from: Experiment | undefined
}) {
  const { path, studyId, user, computers, from } = props
  const { go } = useStep()
  const data = useMapProject(path)
  const { jobs, results, read, reload } = data
  const action = useAction()
  const { draft, change, clear } = useDraft(`rffm-experiment ${studyId} ${path} ${from?.id ?? ''}`)

  const done = (step: string) =>
    (jobs ?? []).filter((job) => job.step === step && job.status === 'succeeded')
  const reader = done(PLACES)[0]
  const makers = [...done(MAKE).slice(0, SHOWN), ...done(WEATHER).slice(0, SHOWN)]
  const weatherReader = done(SERIES)[0]
  useEffect(() => {
    read(reader)
    read(weatherReader)
    makers.forEach(read)
  })

  /** The jobs that were started. Those before a refused one do run. */
  const start = async (step: string, sets: Choices[] = [{}]): Promise<string[]> => {
    const started: string[] = []
    await action.run(async () => {
      try {
        for (const set of sets) started.push((await api.startMapStep(path, step, set)).id)
      } finally {
        reload()
      }
    })
    return started
  }
  const make = async (step: string, sets: Choices[], titles: Record<string, string>) => {
    const started = await start(step, sets)
    if (started.length) {
      change((before) => ({
        ...before,
        added: [...before.added, ...started],
        titles: { ...before.titles, ...titles },
      }))
      window.scrollTo?.({ top: 0 })
    }
    return started
  }
  const active = jobs?.find(isActive)
  const newest = jobs?.[0]
  const failed =
    newest?.status === 'failed' && JOBS.includes(newest.step ?? '') ? newest : undefined
  const shown = reader && results[reader.id]
  const places = shown?.landcover?.kind === 'places' ? shown.landcover.places : undefined
  const made = makers.flatMap((job): Made[] => {
    const { landcover, climate } = results[job.id] ?? {}
    if (landcover?.kind === 'alternative') return [{ jobId: job.id, cover: landcover.manifest }]
    if (climate?.kind === 'alternative') return [{ jobId: job.id, climate: climate.manifest }]
    return []
  })
  const copied = new Set(
    from?.members.flatMap(({ land_cover, climate }) => [
      ...(land_cover ? [land_cover.identity] : []),
      ...(climate ? [climate.identity] : []),
    ]),
  )
  const used = made.filter(
    (each, i) =>
      !draft.removed.includes(each.jobId) &&
      (draft.added.includes(each.jobId) ||
        // The same choices again give the same folder, and one of them is enough.
        (copied.has(identityOf(each)) &&
          made.findIndex((other) => identityOf(other) === identityOf(each)) === i)),
  )
  const present = weatherReader && results[weatherReader.id]?.climate
  const notices = (
    <>
      <ActionError error={data.error || data.problem || action.error} />
      {active && (
        <AtWork
          // The one that runs is told first, and not the newest that waits.
          job={jobs?.find((job) => job.status === 'running') ?? active}
          jobs={jobs ?? []}
          {...{ user, computers, reload }}
        />
      )}
      {failed && <Failure job={failed} />}
      {failed?.error?.includes('first finish the model') && (
        <p>
          <Link className="button primary" to={projectLink(path)}>
            Finish the maps of this basin
          </Link>
        </p>
      )}
      {failed?.error?.includes('unknown step') && <MapToolForExperiments />}
      {!jobs && !data.error && <p role="status">Loading…</p>}
    </>
  )
  const busy = action.busy || active !== undefined
  if (!places || !shown) {
    return (
      <>
        <StepList step="model" done={{}} open={false} onGo={go} />
        <div className="setup-main">
          {notices}
          <h2>Which basin?</h2>
          {props.project}
          {jobs && !active && !reader && (
            <>
              <p>Your computer now reads the maps of this model. That changes nothing in them.</p>
              <button
                type="button"
                className="button primary"
                disabled={busy}
                onClick={() => void start(PLACES)}
              >
                Read the model from my computer
              </button>
            </>
          )}
          {reader && !shown && !data.problem && <p role="status">Loading the model…</p>}
        </div>
      </>
    )
  }
  return (
    <Choose
      key={reader.id}
      {...{ path, studyId, places, shown, made, used, notices, busy, from }}
      project={props.project}
      titles={draft.titles}
      series={present?.kind === 'series' ? present.series : undefined}
      onUse={(id) =>
        change((before) => ({
          ...before,
          added: [...before.added, id],
          removed: before.removed.filter((each) => each !== id),
        }))
      }
      onLeave={(id) =>
        change((before) => ({
          ...before,
          added: before.added.filter((each) => each !== id),
          removed: [...before.removed, id],
        }))
      }
      onName={(name, title) =>
        change((before) => ({ ...before, titles: { ...before.titles, [name]: title } }))
      }
      onSaved={clear}
      onRead={() => void start(PLACES)}
      onReadWeather={() => void start(SERIES)}
      onMakeCover={(sets, titles) => make(MAKE, sets, titles)}
      onMakeWeather={(set, title) => make(WEATHER, [set], { [String(set['climate.name'])]: title })}
    />
  )
}

/** The form that is open, and what it has asked the computer for. */
interface OpenForm {
  kind: 'cover' | 'weather'
  from: Made | undefined
  started: string[]
  /** Another number gives an empty form. */
  n: number
}

function Choose(props: {
  path: string
  studyId: string
  places: Places
  shown: MapStepResult
  /** All that this computer has made for this basin. */
  made: Made[]
  /** Those in this experiment. */
  used: Made[]
  titles: Record<string, string>
  series: WeatherSeries | undefined
  notices: ReactNode
  project: ReactNode
  busy: boolean
  from: Experiment | undefined
  onUse: (jobId: string) => void
  onLeave: (jobId: string) => void
  onName: (name: string, title: string) => void
  onSaved: () => void
  onRead: () => void
  onReadWeather: () => void
  onMakeCover: (sets: Choices[], titles: Record<string, string>) => Promise<string[]>
  onMakeWeather: (set: Choices, title: string) => Promise<string[]>
}) {
  const { path, studyId, places, shown, made, used, titles, series, busy, from } = props
  const navigate = useNavigate()
  const { step, go } = useStep()
  const action = useAction()
  const config = `${folderOf(path)}/${places.config}`
  const [points, setPoints] = useState<Point[]>(
    from?.points ??
      // The outlet of the basin is always there.
      places.gauges.filter(({ subbasin }) => !places.outlets.includes(subbasin)),
  )
  const [baseline, setBaseline] = useState<Baseline>(
    from?.evidence
      ? { config: from.config_path, calibrationId: from.evidence.job_id }
      : { config, calibrationId: null },
  )
  const [model, setModel] = useState<'distributed' | 'semi'>('distributed')
  const [typed, setTyped] = useState<string>()
  const [present, setPresent] = useState(from?.members[0]?.title ?? 'Present')
  const [together, setTogether] = useState(
    from?.members.some((member) => member.land_cover && member.climate) ?? false,
  )
  const [opened, setOpened] = useState<OpenForm>()
  const [asked, setAsked] = useState(false)
  /** Saved, but its runs did not start. */
  const [saved, setSaved] = useState('')

  const sheds = shown.previews.find((map) => map.name === 'watershed')
  const cover = shown.previews.find((map) => map.name === 'landcover_before')
  const table = shown.tables.find((each) => each.name === PLACES)
  const subbasins = (table?.rows ?? []).flatMap(([n]) => (typeof n === 'number' ? [n] : []))
  const covers = used.filter((each) => 'cover' in each)
  const weathers = used.filter((each) => 'climate' in each)
  const others = made.filter((each) => !used.includes(each))
  const titleOf = (each: Made) => titles[nameOf(each)] ?? nameOf(each).replaceAll('_', ' ')
  const canCross = covers.length > 0 && weathers.length > 0
  const planned = [
    ...covers.map((each) => ({ title: titleOf(each), landcover_job_id: each.jobId })),
    ...weathers.map((each) => ({ title: titleOf(each), climate_job_id: each.jobId })),
    ...(canCross && together
      ? covers.flatMap((cover) =>
          weathers.map((weather) => ({
            title: `${titleOf(cover)} + ${titleOf(weather)}`.slice(0, 120),
            landcover_job_id: cover.jobId,
            climate_job_id: weather.jobId,
          })),
        )
      : []),
  ]
  const title =
    typed ??
    (from ? `${from.title.slice(0, 70)}, changed` : used.map(titleOf).join(' and ')).slice(0, 80)
  const open = used.some((each) => !titleOf(each).trim())
    ? { step: 'change' as const, text: 'Give every change a name' }
    : planned.length === 0
      ? { step: 'change' as const, text: 'Choose what changes' }
      : planned.length > MOST
        ? {
            step: 'change' as const,
            text: `Leave some changes out: these are ${planned.length}, and ${MOST} is the most`,
          }
        : undefined
  // It closes when the computer has made what was asked. After a failure the choices are still there.
  const form =
    opened?.started.length && opened.started.every((id) => made.some((each) => each.jobId === id))
      ? undefined
      : opened
  const openForm = (kind: OpenForm['kind'], from?: Made) => {
    setOpened({ kind, from, started: [], n: (opened?.n ?? 0) + 1 })
    if (kind === 'weather' && !series && !busy) props.onReadWeather()
    window.scrollTo?.({ top: 0 })
  }
  const waitFor = async (jobs: Promise<string[]>) => {
    const started = await jobs
    setOpened((before) => before && { ...before, started })
  }
  const names = (kind: 'cover' | 'climate') => made.filter((each) => kind in each).map(nameOf)

  const create = (start: boolean) =>
    void action.run(async () => {
      let id = saved
      if (!id) {
        const experiment = await api.createExperiment(studyId, {
          title,
          config_path: baseline.config,
          model,
          baseline_title: present,
          alternatives: planned,
          points,
          calibration_job_id: baseline.calibrationId,
        })
        id = experiment.id
        setSaved(id)
        props.onSaved()
      }
      if (start) await api.runExperiment(id)
      await navigate(`/experiments/${id}`)
    })
  const problem = !title.trim()
    ? { field: 'x-title', text: 'Give the experiment a name.' }
    : !present.trim()
      ? { field: 'x-present', text: 'Give the run without a change a name.' }
      : undefined
  const submit = (event: FormEvent) => {
    event.preventDefault()
    setAsked(true)
    if (problem) leadTo(problem.field)
    else create(true)
  }

  const runs = planned.length + 1
  const calibration = baseline.calibrationId ? 'From a calibration' : 'Not calibrated'
  const rows: [step: StepId, name: string, value: string, open?: boolean][] = [
    ['model', 'Basin', shown.project.name],
    ['model', 'Parameters', calibration],
    [
      'change',
      'What changes',
      used.length ? used.map(titleOf).join(', ') : 'Nothing yet',
      !used.length,
    ],
    [
      'places',
      'Where to compare',
      `The outlet${points.length ? ` and ${points.length} more` : ''}`,
    ],
  ]
  const at = STEPS.findIndex(({ id }) => id === step)
  const next = STEPS[at + 1]
  const canGoOn = step !== 'change' || (used.length > 0 && !form && !busy)
  return (
    <>
      <StepList
        step={step}
        done={{ model: true, change: used.length > 0, places: step === 'start' }}
        open
        onGo={go}
      />
      <div className="setup-main">
        {props.notices}

        <section hidden={step !== 'model'} aria-labelledby="model">
          <h2 id="model">Which model?</h2>
          {props.project}
          <BaselineChoice config={config} chosen={baseline} onChoose={setBaseline} />
          <details>
            <summary>More settings</summary>
            <div className="start-form">
              <label>
                Kind of model
                <select
                  value={model}
                  onChange={({ target }) => setModel(target.value as typeof model)}
                >
                  <option value="distributed">Fully distributed: every cell</option>
                  <option value="semi">Semi-distributed: averages per subbasin, faster</option>
                </select>
              </label>
              <p>
                <button
                  type="button"
                  className="button small"
                  disabled={busy}
                  onClick={props.onRead}
                >
                  Read the land cover again
                </button>{' '}
                <span className="muted">After you changed the maps of this basin.</span>
              </p>
            </div>
          </details>
        </section>

        <section
          hidden={step !== 'change' || (form !== undefined && busy)}
          aria-labelledby="change"
        >
          <h2 id="change">
            {!form
              ? 'What changes?'
              : form.kind === 'cover'
                ? 'Another land cover'
                : 'Another weather'}
          </h2>
          {!form && (
            <>
              {used.length === 0 ? (
                <p>
                  Choose one of the two. One change is enough: your computer runs the model as it is
                  now, and once more with the change.
                </p>
              ) : (
                <p>
                  These are in your experiment. Go on with “Next”, or add another change to compare
                  more.
                </p>
              )}
              {used.map((each) => (
                <article key={each.jobId} className="card alternative">
                  <div className="start-form">
                    <label>
                      Name in the report
                      <input
                        className="app-auth-input"
                        value={titleOf(each)}
                        maxLength={60}
                        onChange={({ target }) => props.onName(nameOf(each), target.value)}
                      />
                    </label>
                  </div>
                  {'cover' in each ? (
                    <LandCoverChange cover={each.cover} />
                  ) : (
                    <WeatherChange climate={each.climate} />
                  )}
                  <div className="row-actions">
                    <button
                      type="button"
                      className="button small"
                      disabled={busy}
                      onClick={() => openForm('cover' in each ? 'cover' : 'weather', each)}
                    >
                      Make a changed copy
                    </button>
                    <button
                      type="button"
                      className="button small"
                      onClick={() => props.onLeave(each.jobId)}
                    >
                      Leave it out
                    </button>
                  </div>
                </article>
              ))}
              {canCross && (
                <label className="switch">
                  <input
                    type="checkbox"
                    checked={together}
                    onChange={({ target }) => setTogether(target.checked)}
                  />
                  Also run each land cover together with each weather
                </label>
              )}
              {!busy && (
                <div className="option-grid choices">
                  <button type="button" className="option" onClick={() => openForm('cover')}>
                    <span>
                      <strong>{used.length ? 'Add another land cover' : 'The land cover'}</strong>
                      <small>Such as grassland that becomes a town or a forest.</small>
                    </span>
                  </button>
                  <button type="button" className="option" onClick={() => openForm('weather')}>
                    <span>
                      <strong>{used.length ? 'Add another weather' : 'The weather'}</strong>
                      <small>Such as 10 % more rain, or air that is 2 °C warmer.</small>
                    </span>
                  </button>
                </div>
              )}
              {others.length > 0 && (
                <details open={used.length === 0}>
                  <summary>Use one that you made before ({others.length})</summary>
                  <ul className="rows">
                    {others.map((each) => (
                      <li key={each.jobId}>
                        <span>
                          <strong>{titleOf(each)}</strong>
                          <small>{'cover' in each ? 'Land cover' : 'Weather'}</small>
                        </span>
                        <button
                          type="button"
                          className="button small"
                          aria-label={`Use ${titleOf(each)}`}
                          onClick={() => props.onUse(each.jobId)}
                        >
                          Use it
                        </button>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </>
          )}
          {form && (
            <>
              <p>
                <button type="button" className="button small" onClick={() => setOpened(undefined)}>
                  Cancel, and choose again
                </button>
              </p>
              <div>
                {form.kind === 'cover' ? (
                  <>
                    <details>
                      <summary>Look at the land cover as it is now</summary>
                      {cover && (
                        <MapView
                          map={cover}
                          nameOf={(number) =>
                            className(
                              places.all_classes.find((each) => each.number === number) ?? {
                                number,
                                name: null,
                              },
                            )
                          }
                        />
                      )}
                      <StepTables
                        tables={shown.tables.filter((each) => each === table)}
                        sheds={sheds}
                      />
                    </details>
                    <NewLandCover
                      key={form.n}
                      {...{ places, table, sheds, busy }}
                      files={shown.project.files}
                      taken={names('cover')}
                      from={form.from && 'cover' in form.from ? form.from.cover : undefined}
                      onMake={(sets, titles) => void waitFor(props.onMakeCover(sets, titles))}
                    />
                  </>
                ) : series ? (
                  <>
                    <details>
                      <summary>Look at the weather as it is now, and its trends</summary>
                      <WeatherNow series={series} />
                    </details>
                    <NewWeather
                      key={form.n}
                      {...{ series, busy }}
                      taken={names('climate')}
                      from={form.from && 'climate' in form.from ? form.from.climate : undefined}
                      onMake={(set, title) => void waitFor(props.onMakeWeather(set, title))}
                    />
                  </>
                ) : (
                  <p>
                    Your computer must read the weather of this model first.{' '}
                    <button
                      type="button"
                      className="button primary"
                      disabled={busy}
                      onClick={props.onReadWeather}
                    >
                      Read the weather from my computer
                    </button>
                  </p>
                )}
              </div>
            </>
          )}
        </section>

        <section hidden={step !== 'places'} aria-labelledby="points">
          <h2 id="points">Where to compare the floods?</h2>
          <p>
            These places are in already, so you can just go on. Add the outlet of a subbasin if you
            want to see the floods there too.
          </p>
          <PointChoice {...{ points, subbasins }} onChange={setPoints} />
        </section>

        <section hidden={step !== 'start'} aria-labelledby="start">
          <h2 id="start">Is this what you want to run?</h2>
          {open ? (
            <>
              <p>One thing is still open:</p>
              <button type="button" className="button primary" onClick={() => go(open.step)}>
                {open.text}
              </button>
            </>
          ) : (
            <form className="start-form" onSubmit={submit} noValidate>
              <p>
                Your computer runs the model of {shown.project.name} {runs} times. Everything that
                is not named here stays the same.
              </p>
              <ol>
                <li>
                  <strong>{present}</strong>: the model as it is now
                </li>
                {planned.map((each, i) => (
                  <li key={i}>
                    <strong>{each.title}</strong>
                  </li>
                ))}
              </ol>
              {!baseline.calibrationId && (
                <p className="note">
                  <strong>The model is not calibrated.</strong> You can go on, but the sizes of the
                  floods are then not tested with measured flow.{' '}
                  <button type="button" className="button small" onClick={() => go('model')}>
                    Look at the parameters
                  </button>
                </p>
              )}
              <label>
                Name of the experiment
                <input
                  id="x-title"
                  className="app-auth-input"
                  value={title}
                  onChange={(event) => setTyped(event.target.value)}
                  maxLength={80}
                />
                <At field="x-title" problem={asked ? problem : undefined} />
              </label>
              <label>
                Name of the run without a change
                <input
                  id="x-present"
                  className="app-auth-input"
                  value={present}
                  onChange={(event) => setPresent(event.target.value)}
                  maxLength={60}
                />
                <At field="x-present" problem={asked ? problem : undefined} />
              </label>
              <details>
                <summary>What this experiment cannot show</summary>
                <ul>
                  {[
                    ...(covers.length ? places.limitations : []),
                    ...new Set(weathers.flatMap((each) => each.climate.limitations)),
                  ].map((text) => (
                    <li key={text}>{text}</li>
                  ))}
                </ul>
              </details>
              <div className="row-actions">
                <button className="button primary" disabled={action.busy}>
                  {saved ? `Start the ${runs} runs` : `Save and start the ${runs} runs`}
                </button>
                {saved ? (
                  <Link className="button" to={`/experiments/${saved}`}>
                    Open the saved experiment
                  </Link>
                ) : (
                  <button
                    type="button"
                    className="button"
                    disabled={action.busy || problem !== undefined}
                    onClick={() => create(false)}
                  >
                    Only save it
                  </button>
                )}
              </div>
              {saved && action.error && (
                <p>
                  <strong>The experiment is saved, but its runs did not start:</strong>
                </p>
              )}
              <ActionError error={action.error} problems={action.problems} />
              <p className="muted">
                A saved experiment does not change, so its results always belong to it. To try
                something else, make a changed copy on its page.
              </p>
            </form>
          )}
        </section>

        <div className="actions">
          {at > 0 && !(step === 'change' && form) && (
            <button type="button" className="button" onClick={() => go(STEPS[at - 1]!.id)}>
              Back
            </button>
          )}
          {next && canGoOn && (
            <button type="button" className="button primary" onClick={() => go(next.id)}>
              Next: {next.name}
            </button>
          )}
        </div>
      </div>
      <aside aria-labelledby="summary" className="setup-summary">
        <h2 id="summary">Your experiment</h2>
        <ul>
          {rows.map(([to, name, value, open]) => (
            <li key={name}>
              <button type="button" onClick={() => go(to)}>
                <span>{name}</span>
                <strong className={open ? 'open' : undefined}>{value}</strong>
              </button>
            </li>
          ))}
        </ul>
        {used.length > 0 && (
          <p>
            <strong>{runs} runs</strong> on your computer.
          </p>
        )}
        <p className="muted">Nothing runs before you press “Save and start” in the last step.</p>
      </aside>
    </>
  )
}
