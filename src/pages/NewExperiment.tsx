import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { ModelersOnly } from '../components/ModelersOnly'
import { MapToolForExperiments, MapToolNeeded } from '../components/prepare/MapToolNeeded'
import { MapView } from '../components/prepare/MapView'
import { Failure, Working } from '../components/prepare/ProjectSteps'
import { StepTables } from '../components/prepare/StepTables'
import { BaselineChoice, type Baseline } from '../components/study/BaselineChoice'
import { LandCoverChange } from '../components/study/LandCoverChange'
import { NewLandCover } from '../components/study/NewLandCover'
import { PointChoice } from '../components/study/PointChoice'
import { api, canMakeMaps, folderOf, isActive, type Computer, type User } from '../data/api'
import type { Choices, MapStepResult } from '../data/mapSteps'
import type { LandCover, Places, Point } from '../data/studies'
import { useAction } from '../data/useAction'
import { useLinked } from '../data/useBasins'
import { useMapProject } from '../data/useMapProject'

const PLACES = 'landcover_places'
const MAKE = 'landcover'
/** Older ones are still on the computer. The same choices again give them back. */
const SHOWN = 20

/** Design an experiment: one model, and other land covers to compare it with. */
export function NewExperimentPage() {
  const { id = '' } = useParams()
  return (
    <ModelersOnly title="New experiment">
      {(user) => (
        <>
          <p>
            <Link to={`/studies/${id}`}>Back to the study</Link>
          </p>
          <p className="lead">
            Compare the floods of one model under the present and another land cover. Everything
            else stays the same: rain, soil, streams and parameters.
          </p>
          <Design studyId={id} user={user} />
        </>
      )}
    </ModelersOnly>
  )
}

function Design({ studyId, user }: { studyId: string; user: User }) {
  const [search, setSearch] = useSearchParams()
  const { computers, error } = useLinked()
  if (!computers) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  const projects = computers
    .filter(canMakeMaps)
    .flatMap((computer) => computer.projects?.projects ?? [])
    .filter((project) => !project.problem)
  const path = search.get('maps') ?? (projects.length === 1 ? projects[0]!.path : '')
  return (
    <>
      <section aria-labelledby="basin">
        <h2 id="basin">1. The basin</h2>
        {projects.length === 0 && !path ? (
          <>
            <p>
              The land cover changes on the maps of your model, so its maps must be made with{' '}
              <Link to="/prepare">Prepare data</Link>.
            </p>
            {!computers.some((computer) => computer.projects) && (
              <MapToolNeeded computers={computers} />
            )}
          </>
        ) : (
          <div className="start-form">
            <label>
              Project with the maps
              <select value={path} onChange={({ target }) => setSearch({ maps: target.value })}>
                {!projects.some((project) => project.path === path) && (
                  <option value={path}>{path || 'Choose'}</option>
                )}
                {projects.map((project) => (
                  <option key={project.path} value={project.path}>
                    {project.title ?? folderOf(project.path)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </section>
      {path && <Basin key={path} {...{ path, studyId, user, computers }} />}
    </>
  )
}

function Basin(props: { path: string; studyId: string; user: User; computers: Computer[] }) {
  const { path, studyId, user, computers } = props
  const data = useMapProject(path)
  const { jobs, results, read, reload } = data
  const action = useAction()

  const done = (step: string) =>
    (jobs ?? []).filter((job) => job.step === step && job.status === 'succeeded')
  const reader = done(PLACES)[0]
  const makers = done(MAKE).slice(0, SHOWN)
  useEffect(() => {
    read(reader)
    makers.forEach(read)
  })

  const start = (step: string, sets: Choices[] = [{}]) =>
    void action.run(async () => {
      try {
        for (const set of sets) await api.startMapStep(path, step, set)
      } finally {
        // Those before a refused one do run.
        reload()
      }
    })
  const active = jobs?.find(isActive)
  const newest = jobs?.[0]
  const failed =
    newest?.status === 'failed' && [PLACES, MAKE].includes(newest.step ?? '') ? newest : undefined
  const shown = reader && results[reader.id]
  const places = shown?.landcover?.kind === 'places' ? shown.landcover.places : undefined
  const alternatives = makers.flatMap((job) => {
    const answer = results[job.id]?.landcover
    return answer?.kind === 'alternative' ? [{ jobId: job.id, cover: answer.manifest }] : []
  })
  return (
    <>
      <ActionError error={data.error || data.problem || action.error} />
      {active && (
        <Working
          job={active}
          user={user}
          computers={computers}
          project={data.project}
          {...{ reload }}
        />
      )}
      {failed && <Failure job={failed} />}
      {failed?.error?.includes('unknown step') && <MapToolForExperiments />}
      {!jobs && !data.error && <p role="status">Loading…</p>}
      {jobs && !active && (
        <p>
          <button
            type="button"
            className={reader ? 'button small' : 'button primary'}
            disabled={action.busy}
            onClick={() => start(PLACES)}
          >
            {reader ? 'Read the land cover again' : 'Read the land cover from my computer'}
          </button>
        </p>
      )}
      {places && shown && (
        <Choose
          key={reader.id}
          {...{ path, studyId, places, shown, alternatives }}
          busy={action.busy || active !== undefined}
          onMake={(sets) => start(MAKE, sets)}
        />
      )}
    </>
  )
}

interface Alternative {
  jobId: string
  cover: LandCover
}

function Choose(props: {
  path: string
  studyId: string
  places: Places
  shown: MapStepResult
  alternatives: Alternative[]
  busy: boolean
  onMake: (sets: Choices[]) => void
}) {
  const { path, studyId, places, shown, alternatives, busy, onMake } = props
  const navigate = useNavigate()
  const action = useAction()
  const config = `${folderOf(path)}/${places.config}`
  const [left, setLeft] = useState<string[]>([])
  const [titles, setTitles] = useState<Record<string, string>>({})
  const [points, setPoints] = useState<Point[]>(
    // The outlet of the basin is always there.
    places.gauges.filter(({ subbasin }) => !places.outlets.includes(subbasin)),
  )
  const [baseline, setBaseline] = useState<Baseline>({ config, calibrationId: null })
  const [model, setModel] = useState<'distributed' | 'semi'>('distributed')
  const [title, setTitle] = useState('')
  const [present, setPresent] = useState('Present land cover')

  const sheds = shown.previews.find((map) => map.name === 'watershed')
  const cover = shown.previews.find((map) => map.name === 'landcover_before')
  const table = shown.tables.find((each) => each.name === PLACES)
  const subbasins = (table?.rows ?? []).flatMap(([n]) => (typeof n === 'number' ? [n] : []))
  const used = alternatives.filter(({ jobId }) => !left.includes(jobId))
  const titleOf = ({ jobId, cover: { name } }: Alternative) =>
    titles[jobId] ?? name.replaceAll('_', ' ')
  const create = (event: FormEvent) => {
    event.preventDefault()
    void action.run(async () => {
      const experiment = await api.createExperiment(studyId, {
        title,
        config_path: baseline.config,
        model,
        baseline_title: present,
        alternatives: used.map((each) => ({
          title: titleOf(each),
          landcover_job_id: each.jobId,
        })),
        points,
        calibration_job_id: baseline.calibrationId,
      })
      await navigate(`/experiments/${experiment.id}`)
    })
  }
  return (
    <>
      <section aria-labelledby="alternatives">
        <h2 id="alternatives">2. Other land covers</h2>
        <details>
          <summary>The present land cover</summary>
          {cover && <MapView map={cover} />}
          <StepTables tables={shown.tables.filter((each) => each === table)} sheds={sheds} />
        </details>
        {alternatives.map((each) => (
          <article key={each.jobId} className="card alternative">
            <label className="switch">
              <input
                type="checkbox"
                checked={!left.includes(each.jobId)}
                onChange={({ target }) =>
                  setLeft(
                    target.checked ? left.filter((id) => id !== each.jobId) : [...left, each.jobId],
                  )
                }
              />
              <strong>Use “{titleOf(each)}”</strong>
            </label>
            <label>
              Name in the report
              <input
                className="app-auth-input"
                value={titleOf(each)}
                maxLength={60}
                onChange={({ target }) => setTitles({ ...titles, [each.jobId]: target.value })}
              />
            </label>
            <LandCoverChange cover={each.cover} />
          </article>
        ))}
        <details open={alternatives.length === 0}>
          <summary>Make another land cover</summary>
          <NewLandCover
            key={alternatives.length}
            places={places}
            sheds={sheds}
            files={shown.project.files}
            taken={alternatives.map((each) => each.cover.name)}
            busy={busy}
            onMake={onMake}
          />
        </details>
      </section>
      <section aria-labelledby="points">
        <h2 id="points">3. Where to compare</h2>
        <PointChoice {...{ points, subbasins }} onChange={setPoints} />
      </section>
      <section aria-labelledby="model">
        <h2 id="model">4. The model</h2>
        <BaselineChoice config={config} chosen={baseline} onChoose={setBaseline} />
        <div className="start-form">
          <label>
            Kind of model
            <select value={model} onChange={({ target }) => setModel(target.value as typeof model)}>
              <option value="distributed">Fully distributed: every cell</option>
              <option value="semi">Semi-distributed: averages per subbasin</option>
            </select>
          </label>
        </div>
        <details>
          <summary>What this experiment cannot show</summary>
          <ul>
            {places.limitations.map((text) => (
              <li key={text}>{text}</li>
            ))}
          </ul>
        </details>
      </section>
      <section aria-labelledby="save">
        <h2 id="save">5. Save the plan</h2>
        <form className="start-form" onSubmit={create}>
          <label>
            Name of the experiment
            <input
              className="app-auth-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={80}
              pattern=".*\S.*"
              title="Some text"
              required
            />
          </label>
          <label>
            Name of the baseline
            <input
              className="app-auth-input"
              value={present}
              onChange={(event) => setPresent(event.target.value)}
              maxLength={60}
              required
            />
          </label>
          <div className="row-actions">
            <button className="button primary" disabled={action.busy || used.length === 0}>
              Save the experiment
            </button>
            {used.length === 0 && (
              <span className="muted">Make or choose another land cover first.</span>
            )}
          </div>
          <p className="muted">
            This starts nothing yet, and the plan cannot be changed afterwards. That keeps the
            results tied to it.
          </p>
          <ActionError error={action.error} problems={action.problems} />
        </form>
      </section>
    </>
  )
}
