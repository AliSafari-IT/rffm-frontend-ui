import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { ModelChoice } from '../components/ModelChoice'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunStatusBadge } from '../components/RunStatusBadge'
import { NoList, NotInList, PathNote, SettingsCards } from '../components/SettingsCards'
import {
  api,
  isActive,
  isAdmin,
  isModelRun,
  modelFolder,
  modelName,
  RUN_TYPES,
  RUNS_PER_PAGE,
  type Computer,
  type ModelRun,
  type User,
} from '../data/api'
import { basinLists, byBasin, pathProblem, SETTINGS_PATTERN } from '../data/basinList'
import { canRun, startModelRun, useModels, WETSPA } from '../data/models'
import { useAction } from '../data/useAction'
import { useLinked } from '../data/useBasins'
import { usePolling } from '../data/usePolling'

const anyActive = (runs: ModelRun[]) => runs.some(isActive)

export function Runs() {
  return (
    <ModelersOnly title="Runs">
      {(user) => (
        <>
          <StartRun />
          <RunList user={user} />
        </>
      )}
    </ModelersOnly>
  )
}

function StartRun() {
  // /runs?settings=<path> comes from a finished calibration.
  const [search] = useSearchParams()
  const link = search.get('settings') ?? ''
  const { computers, error: lost } = useLinked()
  const [choice, setChoice] = useState<string | null>(null)
  const [typed, setTyped] = useState(link)
  const models = useModels()
  const [picked, setPicked] = useState(WETSPA)
  const model = canRun(picked, computers) ? picked : WETSPA
  const lists = basinLists(computers)
  const files = lists.flatMap((list) => list.files)
  const usable = (path: string | null) =>
    files.find((file) => file.path === path && !file.problem)?.path ?? null
  const chosen = usable(choice) ?? usable(link)
  const file = chosen ?? typed.trim()
  const calibration = `/runs/new-calibration${file && `?settings=${encodeURIComponent(file)}`}`

  if (computers?.length === 0) {
    return (
      <p className="note">
        Models run on your own computer. <Link to="/account/computer">Set up a computer</Link>{' '}
        first, then you can start a run here.
      </p>
    )
  }
  const type = (
    <TypedRun
      model={model}
      path={typed}
      computers={computers}
      onChange={setTyped}
      button={lists.length > 0 ? 'Start the run with this file' : undefined}
    />
  )
  return (
    <section aria-labelledby="start">
      <h2 id="start">Calibrate a model</h2>
      <p>
        Choose the basin, the periods, what to minimise and the parameters, and see your input data
        before anything starts.
      </p>
      <Link className="button primary" to={calibration}>
        Set up a calibration
      </Link>
      <h2>Run a model once</h2>
      {models && models.length > 0 && (
        <ModelChoice models={models} computers={computers} chosen={model} onChoose={setPicked} />
      )}
      {!computers && !lost ? (
        <p role="status">Looking for your computer…</p>
      ) : lists.length > 0 ? (
        <>
          <StartForm model={model} path={chosen} computers={computers}>
            <fieldset className="options">
              <legend>Which settings file?</legend>
              <SettingsCards
                lists={lists}
                pick={byBasin}
                group="settings"
                chosen={chosen}
                onChoose={setChoice}
              />
            </fieldset>
          </StartForm>
          <NotInList open={link !== '' && !usable(link)}>{type}</NotInList>
        </>
      ) : (
        <>
          <NoList names={(computers ?? []).map((computer) => computer.name)} />
          {type}
        </>
      )}
      <p className="muted">
        The model files stay on your computer. Only the results, with the measured flow, and the
        last lines of the log are sent to this website.
      </p>
    </section>
  )
}

function TypedRun(props: {
  model: string
  path: string
  computers: Computer[] | undefined
  onChange: (path: string) => void
  button?: string
}) {
  const { model, path, computers, onChange, button } = props
  // The list can lack a file, such as a link or a very new one, so it does not have the last word.
  const doubtful = pathProblem(path, computers) !== null
  return (
    <StartForm
      model={model}
      path={path.trim()}
      computers={computers}
      button={doubtful ? 'Start anyway' : button}
      primary={!doubtful}
    >
      <label>
        Settings file of the model, in the runner's folder
        <input
          className="app-auth-input"
          value={path}
          onChange={(event) => onChange(event.target.value)}
          maxLength={500}
          pattern={SETTINGS_PATTERN}
          title="The path of a .json file"
          placeholder="basin/config.json"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          required
        />
      </label>
      <PathNote path={path} computers={computers} />
    </StartForm>
  )
}

function StartForm(props: {
  model: string
  path: string | null
  computers: Computer[] | undefined
  children: ReactNode
  button?: string
  primary?: boolean
}) {
  const { model, path, computers, children, button = 'Start the run', primary = true } = props
  const navigate = useNavigate()
  const { busy, error, run } = useAction()
  const start = (event: FormEvent) => {
    event.preventDefault()
    if (!path) return
    void run(async () => {
      const started = await startModelRun(model, path, computers)
      await navigate(`/runs/${started.id}`)
    })
  }
  return (
    <form className="start-form" onSubmit={start}>
      {children}
      <div>
        <button className={primary ? 'button primary' : 'button'} disabled={busy}>
          {button}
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

function RunList({ user }: { user: User }) {
  const [page, setPage] = useState(0)
  const load = useCallback(() => api.runs(page), [page])
  const { data: runs, error } = usePolling(load, anyActive)
  const owners = useOwners(isAdmin(user))

  return (
    <section aria-labelledby="runs">
      <h2 id="runs">{isAdmin(user) ? 'All runs' : 'Your runs'}</h2>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!runs && !error && <p role="status">Loading…</p>}
      {runs?.length === 0 && <p className="muted">{page ? 'No older runs.' : 'No runs yet.'}</p>}
      <ul className="rows">
        {runs?.map((run) => (
          <li key={run.id}>
            <span>
              <Link to={`/runs/${run.id}`}>
                <strong>{modelFolder(run)}</strong>
              </Link>
              <small>
                {[
                  isModelRun(run) ? modelName(run) : RUN_TYPES[run.type],
                  new Date(run.created_at).toLocaleString(),
                  run.runner,
                  run.owner_id && run.owner_id !== user.id && owners?.get(run.owner_id),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </span>
            <RunStatusBadge status={run.status} />
          </li>
        ))}
      </ul>
      <div className="row-actions">
        {page > 0 && (
          <button type="button" className="button small" onClick={() => setPage(page - 1)}>
            Newer runs
          </button>
        )}
        {runs?.length === RUNS_PER_PAGE && (
          <button type="button" className="button small" onClick={() => setPage(page + 1)}>
            Older runs
          </button>
        )}
      </div>
    </section>
  )
}

/** The e-mail addresses behind the runs, which only an admin may see. */
function useOwners(admin: boolean) {
  const [owners, setOwners] = useState<Map<string, string>>()
  useEffect(() => {
    if (!admin) return
    api.users().then(
      (users) => setOwners(new Map(users.map((user) => [user.id, user.email]))),
      () => {},
    )
  }, [admin])
  return owners
}
