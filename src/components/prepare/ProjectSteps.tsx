import { Fragment, useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, folderOf, isActive, type Computer, type ModelRun, type User } from '../../data/api'
import {
  nextStep,
  periodQuery,
  shownValue,
  typedValue,
  type Choices,
  type MapPreview,
  type MapStep,
  type StepStatus,
} from '../../data/mapSteps'
import { useAction } from '../../data/useAction'
import { useMapProject } from '../../data/useMapProject'
import { Connection } from '../Connection'
import { DataPeriods, DaysToChoose } from './DataPeriods'
import { MapToolNeeded, MapToolOld } from './MapToolNeeded'
import { MapThumb, MapView } from './MapView'
import { OptionFields } from './OptionFields'
import { StepTables } from './StepTables'

const STATUS: Record<StepStatus, string> = {
  todo: 'To do',
  waiting: 'Waits',
  done: 'Done',
  outdated: 'Do again',
}

type Project = ReturnType<typeof useMapProject>

/** All steps of one project, and the one that is open. */
export function ProjectSteps({ path, user, computers }: Props) {
  const [query, setQuery] = useSearchParams()
  const data = useMapProject(path)
  const { jobs, project, reload } = data
  const action = useAction()
  const active = jobs?.find(isActive)
  const open = project?.steps.find((step) => step.name === query.get('step'))
  const step = open ?? (project && nextStep(project.steps))

  const start = (name: string, set: Choices = {}, maps: string[] = []) =>
    void action.run(async () => {
      await api.startMapStep(path, name, set, maps)
      // The page stays at this step when it is done, to show its maps.
      if (name !== 'look') void setQuery({ project: path, step: name })
      reload()
    })
  const go = (name: string) => {
    void setQuery({ project: path, step: name })
    window.scrollTo?.({ top: 0 })
  }

  const newest = jobs?.[0]
  const problems = [data.error, data.problem, action.error].filter(Boolean)
  return (
    <>
      <p>
        <Link to="/prepare">All projects</Link>
      </p>
      <h2 className="project-name">{project?.name ?? folderOf(path)}</h2>
      <p className="muted">{path}</p>
      {project && <DataPeriods project={project} />}
      {problems.map((text) => (
        <p key={text} role="alert" className="error">
          {text}
        </p>
      ))}
      {active && (
        <Working job={active} user={user} computers={computers} project={project} reload={reload} />
      )}
      {newest?.status === 'failed' && (newest.step === 'new' || newest.step === 'look') && (
        <Failure job={newest} />
      )}
      {!jobs && !data.error && <p role="status">Loading…</p>}
      {jobs && !project && !active && !data.last && (
        <>
          <p>This website does not know yet how far this project is.</p>
          <button
            type="button"
            className="button primary"
            disabled={action.busy}
            onClick={() => start('look')}
          >
            Read the project from my computer
          </button>
        </>
      )}
      {project && !project.series && computers && <MapToolOld />}
      {project && step && (
        <div className="prepare">
          <nav aria-label="Steps of the preparation" className="prepare-steps">
            <ol>
              {project.steps.map((each, i) => (
                <Fragment key={each.name}>
                  {each.group && each.group !== project.steps[i - 1]?.group && (
                    <li className="group">{each.group}</li>
                  )}
                  <li>
                    <button
                      type="button"
                      aria-current={each.name === step.name ? 'step' : undefined}
                      onClick={() => go(each.name)}
                    >
                      <span>
                        {each.title}
                        {each.optional && <small> optional</small>}
                      </span>
                      <small className={each.status}>
                        {active?.step === each.name ? 'Working' : STATUS[each.status]}
                      </small>
                    </button>
                  </li>
                </Fragment>
              ))}
            </ol>
            <button
              type="button"
              className="button small"
              disabled={action.busy || active !== undefined}
              onClick={() => start('look')}
            >
              Read the project again
            </button>
          </nav>
          <Step
            // What was typed belongs to this state of the step.
            key={`${step.name} ${step.done?.at} ${step.options.map((o) => shownValue(o.value)).join()}`}
            step={step}
            data={data}
            path={path}
            busy={action.busy || active !== undefined}
            onStart={start}
            onGo={go}
          />
        </div>
      )}
    </>
  )
}

interface Props {
  path: string
  user: User
  computers: Computer[] | undefined
}

/** Steps that are not in the list of a project. */
const OTHER_STEPS: Record<string, string> = {
  new: 'Making the project',
  look: 'Reading the project',
  landcover_places: 'Reading the land cover',
  landcover: 'Making another land cover',
  climate_series: 'Reading the weather',
  climate: 'Making another weather',
}

const nameOfStep = (job: ModelRun, project: Project['project']) =>
  OTHER_STEPS[job.step ?? ''] ??
  project?.steps.find((step) => step.name === job.step)?.title ??
  job.step

/** The step that runs or waits now. */
export function Working(props: {
  job: ModelRun
  user: User
  computers: Computer[] | undefined
  project: Project['project']
  reload: () => void
}) {
  const { job, user, computers, project, reload } = props
  const action = useAction()
  const cancel = () =>
    void action.run(async () => {
      await api.cancelRun(job.id)
      reload()
    })
  return (
    <div className="note working">
      <p role="status">
        <strong>{nameOfStep(job, project)}:</strong>{' '}
        {job.status === 'running'
          ? `your computer is working on it${job.runner ? ` (${job.runner})` : ''}.`
          : 'waiting for your computer.'}
      </p>
      {job.needs_newer_runner && computers ? (
        <MapToolNeeded computers={computers} />
      ) : (
        job.status === 'queued' && (
          <Connection
            run={{ ...job, log: [], options: null, progress: null }}
            mine={job.owner_id === user.id}
          />
        )
      )}
      <button type="button" className="button small" disabled={action.busy} onClick={cancel}>
        Cancel
      </button>
      {action.error && (
        <p role="alert" className="error">
          {action.error}
        </p>
      )}
    </div>
  )
}

export const Failure = ({ job }: { job: ModelRun }) => (
  <div className="note failure" role="alert">
    <p>
      <strong>This did not work.</strong> {job.error}
    </p>
    <p>
      <Link to={`/runs/${job.id}`}>See the log</Link>
    </p>
  </div>
)

function Step(props: {
  step: MapStep
  data: Project
  path: string
  busy: boolean
  onStart: (name: string, set?: Choices, maps?: string[]) => void
  onGo: (name: string) => void
}) {
  const { step, data, path, busy, onStart, onGo } = props
  const { project, jobs, read, makerOf, previewsOf } = data
  const [typed, setTyped] = useState<Record<string, string>>({})
  const [shown, setShown] = useState<string>()
  const steps = project?.steps ?? []

  // The place of the outlet is chosen on the map of the flow accumulation.
  const point = step.options.find((option) => option.type === 'point')
  const helper = point && steps.find((each) => each.name === 'flowacc')
  const maker = makerOf(step.name)
  const helperMaker = helper && makerOf(helper.name)
  useEffect(() => read(maker), [maker, read])
  useEffect(() => read(helperMaker), [helperMaker, read])

  const type = (key: string, text: string) => setTyped((before) => ({ ...before, [key]: text }))
  const run = (event: FormEvent) => {
    event.preventDefault()
    const set: Choices = {}
    for (const option of step.options) {
      const text = typed[option.key]
      if (text !== undefined && text !== shownValue(option.value)) {
        set[option.key] = typedValue(option, text)
      }
    }
    onStart(step.name, set)
  }

  const maps = previewsOf(step)
  const map = maps.find((each) => each.name === shown) ?? maps[0]
  const known = Object.entries(step.done?.maps ?? {})
  const has = (name: string) => maps.some((m) => m.name === name)
  const missing = known.filter(([name, { file }]) => file && !has(name)).map(([name]) => name)
  const tables = data.tablesOf(step)
  const lost = Object.keys(step.done?.tables ?? {}).filter(
    (name) => !tables.some((table) => table.name === name),
  )
  // The tables are also shown on the map of the sub-basins, which another step made.
  const sheds = maps.find((each) => each.name === 'watershed')
  const onMap = step.done?.tables && 'watershed' in step.done.maps
  if (lost.length > 0 && onMap && !sheds) missing.push('watershed')
  const wanted = [...lost, ...missing]
  const reading = maker && !data.results[maker.id]
  const failed = jobs?.find((job) => job.step === step.name && !isActive(job))
  const next = steps[steps.indexOf(step) + 1]

  const chosen = point && typedValue(point, typed[point.key] ?? shownValue(point.value))
  const accumulation = previewsOf(helper)[0]
  const config = step.done?.info.config

  return (
    <section className="prepare-step" aria-labelledby="step-title">
      <h2 id="step-title">{step.title}</h2>
      <p>{step.about}</p>
      {step.status === 'outdated' && (
        <p className="note">
          <strong>Do this step again.</strong> {step.why}.
        </p>
      )}
      {failed?.status === 'failed' && <Failure job={failed} />}
      <form className="start-form" onSubmit={run}>
        {project && <DaysToChoose step={step} project={project} typed={typed} onType={type} />}
        {step.options.length > 0 && (
          <OptionFields
            options={step.options}
            files={project?.files ?? []}
            typed={typed}
            onType={type}
          />
        )}
        <div>
          <button
            className={step.status === 'done' ? 'button' : 'button primary'}
            disabled={busy || step.status === 'waiting'}
          >
            {step.done ? 'Run this step again' : 'Run this step'}
          </button>
          {step.status === 'waiting' && <span className="muted"> {step.why}</span>}
        </div>
      </form>

      {point && accumulation && step.status !== 'waiting' && (
        <>
          <h3>Choose the {point.label.toLowerCase()} on the map</h3>
          <p>
            Dark lines are rivers. Zoom in and click on the river where your basin ends. Without a
            place, the outlet is the cell with the largest flow accumulation.
          </p>
          <MapView
            map={accumulation}
            marks={
              Array.isArray(chosen)
                ? [{ place: chosen, name: `${point.label}: ${chosen.join(', ')}` }]
                : undefined
            }
            onPick={(place) => type(point.key, place.join(' '))}
          />
        </>
      )}

      {step.done && (
        <>
          <h3>Result</h3>
          {step.done.facts.length > 0 && (
            <dl className="facts">
              {step.done.facts.map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}
          {step.done.notes.map((note) => (
            <p key={note} className="note">
              {note}
            </p>
          ))}
          <StepTables tables={tables} sheds={sheds} />
          {map && !(onMap && tables.length > 0) && (
            <Maps
              maps={maps}
              shown={map}
              notes={step.done.maps}
              onShow={(name) => setShown(name)}
            />
          )}
          {wanted.length > 0 && (
            <p>
              {reading ? (
                <span role="status">Loading the results…</span>
              ) : (
                <button
                  type="button"
                  className="button small"
                  disabled={busy}
                  onClick={() => onStart('look', {}, wanted.slice(0, 12))}
                >
                  Get{' '}
                  {lost.length > 0
                    ? 'the tables'
                    : missing.length === 1
                      ? 'the map'
                      : `${missing.length} maps`}{' '}
                  from my computer
                </button>
              )}
            </p>
          )}
          {step.done.files.length > 0 && (
            <details>
              <summary>Files on your computer ({step.done.files.length})</summary>
              <ul className="map-files">
                {step.done.files.map((file) => (
                  <li key={file}>
                    <code>{file}</code>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </>
      )}

      {typeof config === 'string' && step.status === 'done' ? (
        <UseModel
          config={`${folderOf(path)}/${config}`}
          periods={steps.find((each) => each.name === 'basin_data')?.done?.info.periods}
        />
      ) : (
        next && (
          <div className="actions">
            <button
              type="button"
              className={step.status === 'done' ? 'button primary' : 'button'}
              onClick={() => onGo(next.name)}
            >
              Next: {next.title}
            </button>
          </div>
        )
      )}
    </section>
  )
}

function Maps(props: {
  maps: MapPreview[]
  shown: MapPreview
  notes: Record<string, { file: string | null }>
  onShow: (name: string) => void
}) {
  const { maps, shown, notes, onShow } = props
  const fileOf = (name: string) => notes[name]?.file?.split('/').at(-1)
  return (
    <>
      <ul className="map-list" aria-label="Maps of this step">
        {maps.map((map) => (
          <li key={map.name}>
            <button type="button" aria-pressed={map === shown} onClick={() => onShow(map.name)}>
              <MapThumb map={map} />
              <strong>{fileOf(map.name) ?? map.title}</strong>
              {fileOf(map.name) && <small>{map.title}</small>}
            </button>
          </li>
        ))}
      </ul>
      <h3>
        {shown.title}
        {fileOf(shown.name) && <small className="muted"> {fileOf(shown.name)}</small>}
      </h3>
      <MapView key={shown.name} map={shown} />
    </>
  )
}

/** After the last step: the model is ready, so calibrate it, check it and predict with it. */
function UseModel({ config, periods }: { config: string; periods: unknown }) {
  const settings = encodeURIComponent(config)
  const chosen = periodQuery(periods)
  return (
    <>
      <h3>The model is ready</h3>
      <p>
        Its settings file is <code>{config}</code>. Go on here:
      </p>
      <ul className="cards use-model">
        <li className="card">
          <h3>Calibrate and validate</h3>
          <p>
            Choose the two periods, and let the model search the parameter values that fit your
            measured flow.
            {chosen && ' The periods that you chose for this project are filled in.'}
          </p>
          <Link
            className="button primary"
            to={`/runs/new-calibration?settings=${settings}${chosen}`}
          >
            Set up a calibration
          </Link>
        </li>
        <li className="card">
          <h3>Predict</h3>
          <p>
            Run the model once, with its first parameter values or those of a finished calibration,
            and see the river flow.
          </p>
          <Link className="button" to={`/runs?settings=${settings}`}>
            Run the model
          </Link>
        </li>
      </ul>
    </>
  )
}
