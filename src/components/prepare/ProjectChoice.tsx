import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, projectLink, type Computer } from '../../data/api'
import { agoText } from '../../data/dates'
import { isMapFile, typedValue, type StepOption } from '../../data/mapSteps'
import { useAction } from '../../data/useAction'
import { useNow } from '../../data/useNow'
import { MapToolNeeded } from './MapToolNeeded'
import { OptionFields } from './OptionFields'
import { Overview } from './Overview'

/** The map projects on the linked computers, and the folders that can become one. */
export function ProjectChoice({ computers }: { computers: Computer[] }) {
  const now = useNow(true)
  const [chosen, setChosen] = useState<string>()
  if (computers.length === 0) {
    return (
      <>
        <p className="note">
          The maps are made on your own computer.{' '}
          <Link to="/account/computer">Set up a computer</Link> first, then you can prepare your
          data here.
        </p>
        <h2>What you will do here</h2>
        <Overview />
      </>
    )
  }
  const telling = computers.filter((computer) => computer.projects)
  if (telling.length === 0) {
    return (
      <>
        <MapToolNeeded computers={computers} />
        <h2>What you will do here</h2>
        <Overview />
      </>
    )
  }
  const folders = telling.flatMap((computer) => computer.projects?.folders ?? [])
  const folder = folders.find((each) => each.path === chosen)
  const names = telling.map((computer) => computer.name).join(' and ')
  const projects = telling.flatMap((computer) => computer.projects?.projects ?? [])
  const at = telling[0]?.projects_at

  return (
    <>
      <details className="prepare-about" open={projects.length === 0}>
        <summary>What you will do here, in five parts</summary>
        <Overview />
      </details>
      <h2>Your projects</h2>
      {projects.length === 0 && <p className="muted">There are no map projects on {names} yet.</p>}
      <ul className="rows">
        {projects.map((project) => (
          <li key={project.path}>
            <span>
              {project.problem ? (
                <strong>{project.title ?? project.path}</strong>
              ) : (
                <Link to={projectLink(project.path)}>
                  <strong>{project.title ?? project.path}</strong>
                </Link>
              )}
              <small>{project.path}</small>
              {project.problem && (
                <small className="error">Cannot be used: {project.problem}</small>
              )}
            </span>
            {!project.problem && (
              <span className="muted">
                {project.done} of {project.steps} steps done
              </span>
            )}
          </li>
        ))}
      </ul>

      <h2>Start a new project</h2>
      {folders.length === 0 ? (
        <p className="note">
          <strong>No folder with new maps was found on {names}.</strong> Make a folder for your
          basin in the folder that <code>workspace</code> names in{' '}
          <code>~/.config/rffm/runner.toml</code>, and put your elevation map in it, such as{' '}
          <code>my-basin/dem30.asc</code>. It appears here after about a minute.
        </p>
      ) : (
        <>
          <p>Choose the folder with your maps. Your own files are only read, never changed.</p>
          <div className="option-grid">
            {folders.map(({ path, files }) => (
              <label key={path} className="option">
                <input
                  type="radio"
                  name="folder"
                  checked={path === chosen}
                  onChange={() => setChosen(path)}
                />
                <span>
                  <strong>{path}</strong>
                  <span>
                    {files.slice(0, 4).join(', ')}
                    {files.length > 4 && ` and ${files.length - 4} more files`}
                  </span>
                </span>
              </label>
            ))}
          </div>
          {folder && <NewProject key={folder.path} {...folder} />}
        </>
      )}
      {at && (
        <p className="muted">
          Found in the runner's folder on {names}, {agoText(at, now)}. The maps stay on your
          computer; this website gets the status of the steps and a small picture of each map.
        </p>
      )}
    </>
  )
}

const option = (key: string, label: string, more: Partial<StepOption>): StepOption => ({
  key,
  label,
  type: 'text',
  default: null,
  unit: '',
  help: '',
  min: null,
  max: null,
  required: false,
  choices: [],
  value: null,
  ...more,
})

/** What a project needs to begin. The rest is asked step by step. */
const FIRST: StepOption[] = [
  option('project.name', 'Name', {}),
  option('project.crs', 'Coordinate system', {
    required: true,
    help: 'EPSG code of the maps, in metres, such as EPSG:32631',
  }),
  option('inputs.elevation', 'Elevation map', { type: 'file', required: true, unit: 'm' }),
  option('project.dt_hours', 'Time step of the model', {
    type: 'whole',
    unit: 'hours',
    default: 24,
    min: 1,
    max: 24,
    help: '24 is daily, 1 is hourly',
  }),
]

const looksLikeElevation = (file: string) => /dem|elev|dtm/i.test(file) && isMapFile(file)

function NewProject({ path, files }: { path: string; files: string[] }) {
  const maps = files.filter(isMapFile)
  const guess = maps.find(looksLikeElevation) ?? (maps.length === 1 ? maps[0]! : '')
  const [typed, setTyped] = useState<Record<string, string>>({
    'project.name': path.split('/').at(-1) ?? path,
    'inputs.elevation': guess,
  })
  const navigate = useNavigate()
  const { busy, error, run } = useAction()
  const start = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const set = Object.fromEntries(
        FIRST.map((each) => [each.key, typedValue(each, typed[each.key] ?? '')] as const).filter(
          ([, value]) => value !== null,
        ),
      )
      const settings = `${path}/maps.toml`
      await api.startMapStep(settings, 'new', set)
      await navigate(projectLink(settings))
    })
  }
  return (
    <form className="start-form new-project" onSubmit={start}>
      <h3>New project in {path}</h3>
      <OptionFields
        options={FIRST}
        files={maps}
        typed={typed}
        onType={(key, text) => setTyped((before) => ({ ...before, [key]: text }))}
      />
      <div>
        <button className="button primary" disabled={busy}>
          Make the project
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  )
}
