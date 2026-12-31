import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { ActionError } from '../components/ActionError'
import { ModelersOnly } from '../components/ModelersOnly'
import { api, isAdmin, type User } from '../data/api'
import { useAction } from '../data/useAction'
import { once, usePolling } from '../data/usePolling'

/** All saved projects, and a form for a new one. */
export function Scenarios() {
  return (
    <ModelersOnly title="Scenarios">
      {(user) => (
        <>
          <p className="lead">
            Keep the runs of one study together. A project holds scenarios: runs that you save,
            change and start again, each with its own input, boundary conditions and options.
          </p>
          <Projects user={user} />
          <NewProject />
        </>
      )}
    </ModelersOnly>
  )
}

function Projects({ user }: { user: User }) {
  const [archived, setArchived] = useState(false)
  const [everyone, setEveryone] = useState(false)
  const load = useCallback(() => api.projects(archived, !everyone), [archived, everyone])
  const { data: projects, error } = usePolling(load, once)
  return (
    <section aria-labelledby="projects">
      <h2 id="projects">{archived ? 'Archived projects' : 'Projects'}</h2>
      <ActionError error={error} />
      {!projects && !error && <p role="status">Loading…</p>}
      {projects?.length === 0 && (
        <p className="muted">{archived ? 'Nothing is archived.' : 'No projects yet.'}</p>
      )}
      <ul className="rows">
        {projects?.map((project) => (
          <li key={project.id}>
            <span>
              <Link to={`/scenarios/projects/${project.id}`}>
                <strong>{project.title}</strong>
              </Link>
              {project.description && <small className="request">{project.description}</small>}
              <small>
                Changed {new Date(project.updated_at).toLocaleString()}
                {project.owner_id !== user.id && ' · of someone else'}
              </small>
            </span>
          </li>
        ))}
      </ul>
      <div className="row-actions">
        <button type="button" className="button small" onClick={() => setArchived(!archived)}>
          {archived ? 'Show current projects' : 'Show archived projects'}
        </button>
        {isAdmin(user) && (
          <button type="button" className="button small" onClick={() => setEveryone(!everyone)}>
            {everyone ? 'Show only my projects' : "Show everyone's projects"}
          </button>
        )}
      </div>
    </section>
  )
}

function NewProject() {
  const navigate = useNavigate()
  const { busy, error, problems, run } = useAction()
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const create = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const project = await api.createProject(title, description)
      await navigate(`/scenarios/projects/${project.id}`)
    })
  }
  return (
    <section aria-labelledby="new">
      <h2 id="new">New project</h2>
      <form className="start-form" onSubmit={create}>
        <ProjectFields {...{ title, setTitle, description, setDescription }} />
        <div>
          <button className="button primary" disabled={busy}>
            Create the project
          </button>
        </div>
        <ActionError error={error} problems={problems} />
      </form>
    </section>
  )
}

export function ProjectFields(props: {
  title: string
  setTitle: (title: string) => void
  description: string
  setDescription: (description: string) => void
}) {
  return (
    <>
      <label>
        Name
        <input
          className="app-auth-input"
          value={props.title}
          onChange={(event) => props.setTitle(event.target.value)}
          maxLength={120}
          pattern=".*\S.*"
          title="Some text"
          required
        />
      </label>
      <label>
        Description (optional)
        <textarea
          className="app-auth-input"
          rows={3}
          value={props.description}
          onChange={(event) => props.setDescription(event.target.value)}
          maxLength={2000}
        />
      </label>
    </>
  )
}
