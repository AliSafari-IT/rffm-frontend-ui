import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { CalibrationFields } from '../components/CalibrationFields'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunStatusBadge } from '../components/RunStatusBadge'
import {
  api,
  isActive,
  isAdmin,
  modelFolder,
  RUN_TYPES,
  RUNS_PER_PAGE,
  type ModelRun,
  type User,
} from '../data/api'
import { DEFAULT_OPTIONS, toChoice, toOptions } from '../data/calibration'
import { useAction } from '../data/useAction'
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
  const navigate = useNavigate()
  // /runs?settings=<path> comes from a finished calibration.
  const [search] = useSearchParams()
  const [path, setPath] = useState(search.get('settings') ?? '')
  const [calibrate, setCalibrate] = useState(false)
  const [choice, setChoice] = useState(() => toChoice(DEFAULT_OPTIONS))
  const [linked, setLinked] = useState(true)
  const { busy, error, run } = useAction()

  useEffect(() => {
    // When this fails, the form stays: the API checks everything again.
    api.computers().then(
      (computers) => setLinked(computers.length > 0),
      () => {},
    )
  }, [])

  const start = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const file = path.trim()
      const started = calibrate
        ? await api.startCalibration(file, toOptions(choice))
        : await api.startRun(file)
      await navigate(`/runs/${started.id}`)
    })
  }

  if (!linked) {
    return (
      <p className="note">
        Models run on your own computer. <Link to="/account">Link a computer</Link> first, then you
        can start a run here.
      </p>
    )
  }
  return (
    <section aria-labelledby="start">
      <h2 id="start">Start a run</h2>
      <form className="start-form" onSubmit={start}>
        <fieldset className="choice">
          <legend>What should the runner do?</legend>
          <label>
            <input
              type="radio"
              name="type"
              checked={!calibrate}
              onChange={() => setCalibrate(false)}
            />
            Model run
          </label>
          <label>
            <input
              type="radio"
              name="type"
              checked={calibrate}
              onChange={() => setCalibrate(true)}
            />
            Calibration
          </label>
        </fieldset>
        <label>
          Settings file of the model, in the runner's folder
          <input
            className="app-auth-input"
            value={path}
            onChange={(event) => setPath(event.target.value)}
            maxLength={500}
            placeholder="basin/config.json"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            required
          />
        </label>
        {calibrate && (
          <>
            <CalibrationFields choice={choice} onChange={setChoice} />
            <p className="note">
              A calibration can take hours, and other runs on that computer wait until it is
              finished. Leave the computer on. The runner continues after the computer has slept.
            </p>
          </>
        )}
        <div>
          <button className="button primary" disabled={busy}>
            Start
          </button>
        </div>
      </form>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p className="muted">
        The model files stay on your computer. Only the results and the last lines of the log are
        sent to this website.
      </p>
    </section>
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
                  run.type !== 'run_package' && RUN_TYPES[run.type],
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
