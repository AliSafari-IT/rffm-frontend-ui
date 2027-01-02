import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { BoundaryFiles } from '../components/BoundaryFiles'
import { ConfirmButton } from '../components/ConfirmButton'
import { ModelersOnly } from '../components/ModelersOnly'
import {
  api,
  projectLink,
  solverName,
  type Computer,
  type Project,
  type ProjectChange,
} from '../data/api'
import { useAction } from '../data/useAction'
import { useLinked } from '../data/useBasins'
import { once, usePolling } from '../data/usePolling'
import { ProjectFields } from './Scenarios'
import { StudyFields } from './StudyPage'

export function ProjectPage() {
  const { id = '' } = useParams()
  return (
    <ModelersOnly title="Project">
      {() => (
        <>
          <p>
            <Link to="/scenarios">All projects</Link>
          </p>
          <Opened key={id} id={id} />
        </>
      )}
    </ModelersOnly>
  )
}

function Opened({ id }: { id: string }) {
  const load = useCallback(() => api.project(id), [id])
  const loadFiles = useCallback(() => api.boundaryFiles(id), [id])
  const { data, error, reload } = usePolling(load, once)
  const files = usePolling(loadFiles, once)
  if (!data) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  const { project, version } = data
  return (
    <>
      <h2>{project.title}</h2>
      {project.description && <p className="lines">{project.description}</p>}
      {project.archived && (
        <p className="note">
          <strong>This project is archived.</strong> You can look at it, but nothing in it can be
          changed or started until you take it back.
        </p>
      )}
      <StudyList project={project} />
      <ScenarioList project={project} />
      {files.error && <ActionError error={files.error} />}
      {files.data && (
        <BoundaryFiles
          projectId={id}
          files={files.data}
          closed={project.archived}
          reload={files.reload}
        />
      )}
      <Settings key={version ?? project.updated_at} {...{ project, version, reload }} />
    </>
  )
}

function StudyList({ project }: { project: Project }) {
  const navigate = useNavigate()
  const [archived, setArchived] = useState(false)
  const load = useCallback(() => api.studies(project.id, archived), [project.id, archived])
  const { data: studies, error } = usePolling(load, once)
  const action = useAction()
  const [title, setTitle] = useState('')
  const [question, setQuestion] = useState('')
  const create = (event: FormEvent) => {
    event.preventDefault()
    void action.run(async () => {
      const study = await api.createStudy(project.id, title, question)
      await navigate(`/studies/${study.id}`)
    })
  }
  return (
    <section aria-labelledby="studies">
      <h3 id="studies">{archived ? 'Archived studies' : 'Studies'}</h3>
      <p>
        What does another land cover or another weather do to the floods? Begin here to compare
        that.
      </p>
      <ActionError error={error} />
      {!studies && !error && <p role="status">Loading…</p>}
      {studies?.length === 0 && (
        <p className="muted">{archived ? 'Nothing is archived.' : 'No studies yet.'}</p>
      )}
      <ul className="rows">
        {studies?.map((study) => (
          <li key={study.id}>
            <span>
              <Link to={`/studies/${study.id}`}>
                <strong>{study.title}</strong>
              </Link>
              <small className="request">{study.question}</small>
            </span>
          </li>
        ))}
      </ul>
      {!project.archived && (
        <details open={studies?.length === 0 && !archived}>
          <summary>New study</summary>
          <form className="start-form" onSubmit={create}>
            <StudyFields {...{ title, setTitle, question, setQuestion }} />
            <div>
              <button className="button primary" disabled={action.busy}>
                Create the study
              </button>
            </div>
            <ActionError error={action.error} problems={action.problems} />
          </form>
        </details>
      )}
      <button type="button" className="button small" onClick={() => setArchived(!archived)}>
        {archived ? 'Show current studies' : 'Show archived studies'}
      </button>
    </section>
  )
}

function ScenarioList({ project }: { project: Project }) {
  const [archived, setArchived] = useState(false)
  const load = useCallback(() => api.scenarios(project.id, archived), [project.id, archived])
  const { data: scenarios, error } = usePolling(load, once)
  return (
    <section aria-labelledby="scenarios">
      <h3 id="scenarios">{archived ? 'Archived scenarios' : 'Scenarios'}</h3>
      <p>
        One run that you save with its settings, to change and start again. An experiment makes its
        own scenarios.
      </p>
      <ActionError error={error} />
      {!scenarios && !error && <p role="status">Loading…</p>}
      {scenarios?.length === 0 && (
        <p className="muted">{archived ? 'Nothing is archived.' : 'No scenarios yet.'}</p>
      )}
      <ul className="rows">
        {scenarios?.map((scenario) => (
          <li key={scenario.id}>
            <span>
              <Link to={`/scenarios/${scenario.id}`}>
                <strong>{scenario.title}</strong>
              </Link>
              <small>
                {solverName(scenario.solver)} · revision {scenario.latest_revision} · changed{' '}
                {new Date(scenario.updated_at).toLocaleString()}
              </small>
            </span>
          </li>
        ))}
      </ul>
      <div className="row-actions">
        {!project.archived && (
          <Link className="button primary" to={`/scenarios/projects/${project.id}/new`}>
            New scenario
          </Link>
        )}
        <button type="button" className="button small" onClick={() => setArchived(!archived)}>
          {archived ? 'Show current scenarios' : 'Show archived scenarios'}
        </button>
      </div>
    </section>
  )
}

function Settings(props: { project: Project; version: string | null; reload: () => void }) {
  const { project, version, reload } = props
  const navigate = useNavigate()
  const { computers } = useLinked()
  const { busy, error, problems, run } = useAction()
  const [title, setTitle] = useState(project.title)
  const [description, setDescription] = useState(project.description ?? '')
  const [computerId, setComputerId] = useState(project.computer_id ?? '')
  const [folder, setFolder] = useState(project.folder ?? '')
  const change = (body: ProjectChange) =>
    run(async () => {
      await api.changeProject(project.id, version, body)
      reload()
    })
  const save = (event: FormEvent) => {
    event.preventDefault()
    void change({
      title,
      description: description.trim() || null,
      computer_id: computerId || null,
      folder: folder.trim() || null,
    })
  }
  const maps = mapProject(project, computers)
  return (
    <section aria-labelledby="settings" className="manage">
      <h3 id="settings">About this project</h3>
      {maps && (
        <p>
          Its maps are made on <Link to={projectLink(maps)}>Prepare data</Link>.
        </p>
      )}
      <details>
        <summary>Name, description and folder</summary>
        <form className="start-form" onSubmit={save}>
          <ProjectFields {...{ title, setTitle, description, setDescription }} />
          <label>
            Computer with the files (optional)
            <select value={computerId} onChange={(event) => setComputerId(event.target.value)}>
              <option value="">Not named</option>
              {computerId && !computers?.some((computer) => computer.id === computerId) && (
                <option value={computerId}>A computer that is not in your list</option>
              )}
              {computers?.map((computer) => (
                <option key={computer.id} value={computer.id}>
                  {computer.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Folder of the basin on that computer (optional)
            <input
              className="app-auth-input"
              value={folder}
              onChange={(event) => setFolder(event.target.value)}
              maxLength={500}
              placeholder="mybasin"
              autoCapitalize="none"
              spellCheck={false}
            />
          </label>
          <p className="muted">
            The computer and the folder are only a note for you. Your maps and tables stay there.
          </p>
          <div>
            <button className="button" disabled={busy}>
              Save
            </button>
          </div>
        </form>
      </details>
      <ActionError error={error} problems={problems} />
      <div className="row-actions">
        {project.archived ? (
          <button
            type="button"
            className="button small"
            disabled={busy}
            onClick={() => void change({ archived: false })}
          >
            Take it back from the archive
          </button>
        ) : (
          <ConfirmButton
            label="Archive the project"
            question="It goes out of the list. Runs and results stay."
            yes="Yes, archive"
            no="Keep it"
            busy={busy}
            onConfirm={() => void change({ archived: true })}
          />
        )}
        <ConfirmButton
          label="Delete the project"
          question="Only a project without studies, scenarios and files can be deleted."
          yes="Yes, delete"
          no="Keep it"
          busy={busy}
          onConfirm={() =>
            void run(async () => {
              await api.deleteProject(project.id)
              await navigate('/scenarios')
            })
          }
        />
      </div>
    </section>
  )
}

/** The project on the page “Prepare data” in the same folder. */
function mapProject(project: Project, computers: Computer[] | undefined) {
  if (!project.folder) return undefined
  return computers
    ?.filter(({ id }) => !project.computer_id || id === project.computer_id)
    .flatMap((computer) => computer.projects?.projects ?? [])
    .find(({ path }) => path.startsWith(`${project.folder}/`))?.path
}
