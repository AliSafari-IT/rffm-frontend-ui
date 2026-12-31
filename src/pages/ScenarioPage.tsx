import { useCallback, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { ConfirmButton } from '../components/ConfirmButton'
import { ModelChoice } from '../components/ModelChoice'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunStatusBadge } from '../components/RunStatusBadge'
import { ScenarioForm } from '../components/ScenarioForm'
import {
  api,
  isActive,
  resultsPage,
  SCENARIO_RUNS,
  solverName,
  type Revision,
  type RunConfig,
  type Scenario,
  type ScenarioRun,
} from '../data/api'
import { canRun, useModels, WETSPA } from '../data/models'
import { runnerProblem } from '../data/scenarios'
import { useAction } from '../data/useAction'
import { useLinked } from '../data/useBasins'
import { once, usePolling } from '../data/usePolling'

export function NewScenario() {
  const { id = '' } = useParams()
  return (
    <ModelersOnly title="New scenario">
      {() => (
        <>
          <p>
            <Link to={`/scenarios/projects/${id}`}>Back to the project</Link>
          </p>
          <Create projectId={id} />
        </>
      )}
    </ModelersOnly>
  )
}

function Create({ projectId }: { projectId: string }) {
  const navigate = useNavigate()
  const models = useModels()
  const { computers } = useLinked()
  const loadFiles = useCallback(() => api.boundaryFiles(projectId), [projectId])
  const files = usePolling(loadFiles, once)
  const [picked, setPicked] = useState(WETSPA)
  const model = canRun(picked, computers) ? picked : WETSPA
  if (files.error) return <ActionError error={files.error} />
  // The form fills in what it finds on the computer, so it waits for the list.
  if (!computers || !files.data) return <p role="status">Loading…</p>
  return (
    <>
      {models && models.length > 0 && (
        <ModelChoice models={models} computers={computers} chosen={model} onChoose={setPicked} />
      )}
      <ScenarioForm
        key={model}
        solver={model}
        computers={computers}
        files={files.data}
        onSave={async (config) => {
          const scenario = await api.createScenario(projectId, config.title, config)
          await navigate(`/scenarios/${scenario.id}`)
        }}
        actions={({ busy }) => (
          <div>
            <button className="button primary" disabled={busy}>
              Save the scenario
            </button>
          </div>
        )}
      />
      <p className="muted">Saving starts nothing. You can run the scenario on its own page.</p>
    </>
  )
}

export function ScenarioPage() {
  const { id = '' } = useParams()
  return <ModelersOnly title="Scenario">{() => <Opened key={id} id={id} />}</ModelersOnly>
}

function Opened({ id }: { id: string }) {
  const [search, setSearch] = useSearchParams()
  const wanted = Number(search.get('revision')) || undefined
  const load = useCallback(async () => {
    const { latest, ...scenario } = await api.scenario(id)
    const older = wanted && wanted !== latest.revision
    const [shown, files, { project }] = await Promise.all([
      older ? api.revision(id, wanted) : latest,
      api.boundaryFiles(scenario.project_id),
      api.project(scenario.project_id),
    ])
    return { scenario, shown, files, project }
  }, [id, wanted])
  const { data, error, reload } = usePolling(load, once)
  const { computers } = useLinked()
  const [saved, setSaved] = useState(0)
  if (!data) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  const { scenario, shown, files, project } = data
  const closed = scenario.archived || project.archived
  const afterSave = () => {
    setSaved((n) => n + 1)
    if (wanted) setSearch({})
    else reload()
  }
  return (
    <>
      <p>
        <Link to={`/scenarios/projects/${project.id}`}>{project.title}</Link>
      </p>
      <h2>{scenario.title}</h2>
      <p>
        {solverName(scenario.solver)}, revision {shown.revision} of {scenario.latest_revision}
        {shown.revision !== scenario.latest_revision && (
          <>
            {'. '}
            <Link to={`/scenarios/${id}`}>Open the latest</Link>
          </>
        )}
        {scenario.cloned_from && (
          <>
            {'. '}
            <Link
              to={`/scenarios/${scenario.cloned_from.scenario_id}?revision=${scenario.cloned_from.revision}`}
            >
              Copied from another scenario
            </Link>
          </>
        )}
      </p>
      {shown.note && <p className="muted lines">{shown.note}</p>}
      {closed && (
        <p className="note">
          <strong>
            {scenario.archived ? 'This scenario is archived.' : 'The project is archived.'}
          </strong>{' '}
          It cannot be changed or started until you take it back.
        </p>
      )}
      <ActionError error={error} />
      <Editor
        key={`${shown.revision} ${shown.config_sha256}`}
        {...{ scenario, shown, files, computers, closed, afterSave }}
      />
      <Revisions key={saved} id={id} shown={shown.revision} latest={scenario.latest_revision} />
      <Manage {...{ scenario, shown, projectArchived: project.archived, reload }} />
    </>
  )
}

function Editor(props: {
  scenario: Scenario
  shown: Revision
  files: Parameters<typeof ScenarioForm>[0]['files']
  computers: Parameters<typeof ScenarioForm>[0]['computers']
  closed: boolean
  afterSave: () => void
}) {
  const { scenario, shown, files, computers, closed, afterSave } = props
  const [changed, setChanged] = useState(false)
  const [note, setNote] = useState('')
  const config = shown.config as RunConfig
  const save = async (next: RunConfig) => {
    await api.addRevision(scenario.id, scenario.latest_revision, note, next)
    afterSave()
  }
  return (
    <>
      <Runs {...{ scenario, revision: shown.revision, config, computers, closed, changed }} />
      <section aria-labelledby="setup">
        <h3 id="setup">Input, boundaries and options</h3>
        <ScenarioForm
          solver={scenario.solver}
          base={config}
          closed={closed}
          computers={computers}
          files={files}
          onSave={save}
          onChanged={setChanged}
          actions={(state) =>
            state.changed && (
              <>
                <label>
                  What did you change? (optional)
                  <input
                    className="app-auth-input"
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    maxLength={500}
                  />
                </label>
                <div>
                  <button className="button primary" disabled={state.busy}>
                    Save as revision {scenario.latest_revision + 1}
                  </button>
                </div>
              </>
            )
          }
        />
      </section>
    </>
  )
}

const anyActive = (runs: ScenarioRun[]) => runs.some(({ job }) => isActive(job))

function Runs(props: {
  scenario: Scenario
  revision: number
  config: RunConfig
  computers: Parameters<typeof runnerProblem>[1]
  closed: boolean
  changed: boolean
}) {
  const { scenario, revision, config, computers, closed, changed } = props
  const { id } = scenario
  const load = useCallback(() => api.scenarioRuns(id), [id])
  const { data: runs, error, reload } = usePolling(load, anyActive)
  const action = useAction()
  // Pressing again after a lost connection must not start a second run.
  const key = useRef('')
  const start = () =>
    void action.run(async () => {
      key.current ||= randomKey()
      await api.runScenario(id, revision, key.current)
      key.current = ''
      reload()
    })
  const problem = runnerProblem(config, computers)
  return (
    <section aria-labelledby="runs">
      <h3 id="runs">Runs</h3>
      {!closed && (
        <>
          <p className="row-actions">
            <button
              type="button"
              className="button primary"
              disabled={action.busy || changed}
              onClick={start}
            >
              Run revision {revision}
            </button>
            {changed && <span className="muted">Save your changes first.</span>}
          </p>
          {problem && (
            <p className="note">
              {problem} <Link to="/account/computer">Set up a computer</Link>. A run that you start
              now waits for it.
            </p>
          )}
        </>
      )}
      <ActionError error={action.error} problems={action.problems} />
      <ActionError error={error} />
      {runs?.length === 0 && <p className="muted">No runs yet.</p>}
      <ul className="rows">
        {runs?.map(({ job, revision: ran }) => (
          <li key={job.id}>
            <span>
              <Link to={`/runs/${job.id}`}>
                <strong>Run of revision {ran}</strong>
              </Link>
              <small>
                {[new Date(job.created_at).toLocaleString(), job.runner]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </span>
            <span className="row-actions">
              {job.status === 'succeeded' && (
                <Link className="button small" to={resultsPage(job)}>
                  Open the results
                </Link>
              )}
              <RunStatusBadge status={job.status} />
            </span>
          </li>
        ))}
      </ul>
      {runs?.length === SCENARIO_RUNS && (
        <p className="muted">
          These are the last {SCENARIO_RUNS} runs. All of them are under{' '}
          <Link to="/runs">Runs</Link>.
        </p>
      )}
    </section>
  )
}

/** `randomUUID` is only there on a page that came over https or from this computer. */
const randomKey = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (n) => n.toString(36)).join('-')

function Revisions({ id, shown, latest }: { id: string; shown: number; latest: number }) {
  const [open, setOpen] = useState(false)
  return (
    <details className="folded" open={open} onToggle={(event) => setOpen(event.currentTarget.open)}>
      <summary>All revisions ({latest})</summary>
      {open && <RevisionList id={id} shown={shown} />}
    </details>
  )
}

function RevisionList({ id, shown }: { id: string; shown: number }) {
  const load = useCallback(() => api.revisions(id), [id])
  const { data: revisions, error } = usePolling(load, once)
  return (
    <>
      <ActionError error={error} />
      {!revisions && !error && <p role="status">Loading…</p>}
      <ul className="rows">
        {revisions?.map(({ revision, note, created_at }) => (
          <li key={revision}>
            <span>
              <strong>Revision {revision}</strong>
              {note && <small className="request">{note}</small>}
              <small>{new Date(created_at).toLocaleString()}</small>
            </span>
            {revision === shown ? (
              <span className="muted">Open now</span>
            ) : (
              <Link className="button small" to={`/scenarios/${id}?revision=${revision}`}>
                Open revision {revision}
              </Link>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

function Manage(props: {
  scenario: Scenario
  shown: Revision
  projectArchived: boolean
  reload: () => void
}) {
  const { scenario, shown, projectArchived, reload } = props
  const navigate = useNavigate()
  const { busy, error, problems, run } = useAction()
  const [title, setTitle] = useState(scenario.title)
  const [copy, setCopy] = useState(`${scenario.title.slice(0, 113)}, copy`)
  const change = (body: { title?: string; archived?: boolean }) =>
    run(async () => {
      await api.changeScenario(scenario.id, body)
      reload()
    })
  const submit = (action: () => Promise<void>) => (event: FormEvent) => {
    event.preventDefault()
    void action()
  }
  const name = (label: string, value: string, set: (value: string) => void) => (
    <label>
      {label}
      <input
        className="app-auth-input"
        value={value}
        onChange={(event) => set(event.target.value)}
        maxLength={120}
        pattern=".*\S.*"
        title="Some text"
        required
      />
    </label>
  )
  return (
    <section aria-labelledby="manage" className="manage">
      <h3 id="manage">Copy, rename or archive</h3>
      {!projectArchived && (
        <>
          <form
            className="link-form"
            onSubmit={submit(() =>
              run(async () => {
                const made = await api.copyScenario(scenario.id, copy, shown.revision)
                await navigate(`/scenarios/${made.id}`)
              }),
            )}
          >
            {name(`Copy revision ${shown.revision} to a new scenario`, copy, setCopy)}
            <button className="button" disabled={busy}>
              Copy
            </button>
          </form>
          <form className="link-form" onSubmit={submit(() => change({ title }))}>
            {name('Name of this scenario', title, setTitle)}
            <button className="button" disabled={busy || title === scenario.title}>
              Rename
            </button>
          </form>
        </>
      )}
      <ActionError error={error} problems={problems} />
      <div className="row-actions">
        <button
          type="button"
          className="button small"
          disabled={busy}
          onClick={() => void change({ archived: !scenario.archived })}
        >
          {scenario.archived ? 'Take it back from the archive' : 'Archive the scenario'}
        </button>
        <ConfirmButton
          label="Delete the scenario"
          question="All its revisions go too. A scenario with runs cannot be deleted, only archived."
          yes="Yes, delete"
          no="Keep it"
          busy={busy}
          onConfirm={() =>
            void run(async () => {
              await api.deleteScenario(scenario.id)
              await navigate(`/scenarios/projects/${scenario.project_id}`)
            })
          }
        />
      </div>
    </section>
  )
}
