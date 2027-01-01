import { api, type Computer, type ModelRun, type User } from '../../data/api'
import { clockText } from '../../data/dates'
import { useAction } from '../../data/useAction'
import { useNow } from '../../data/useNow'
import { ActionError } from '../ActionError'
import { Connection } from '../Connection'
import { MapToolNeeded } from '../prepare/MapToolNeeded'

/** What the computer does in a step, and what the person can do when it is ready. */
const WORK: Record<string, [title: string, work: string, next: string]> = {
  landcover_places: [
    'Reading your model',
    'Your computer reads the maps',
    'Then you choose what changes.',
  ],
  landcover: [
    'Making the other land cover',
    'Your computer makes the new maps',
    'Then it is in your experiment, and you go on with “Next”.',
  ],
  climate_series: [
    'Reading the weather',
    'Your computer reads the weather tables',
    'Then you say how the weather changes.',
  ],
  climate: [
    'Making the other weather',
    'Your computer makes the new tables',
    'Then it is in your experiment, and you go on with “Next”.',
  ],
}

const secondsOf = (job: ModelRun) =>
  job.started_at && job.finished_at
    ? (Date.parse(job.finished_at) - Date.parse(job.started_at)) / 1000
    : null

/** Where the work is that was sent to the computer. It follows the job by itself. */
export function AtWork(props: {
  job: ModelRun
  /** Of the same basin, the newest first. */
  jobs: ModelRun[]
  user: User
  computers: Computer[]
  reload: () => void
}) {
  const { job, jobs, user, computers, reload } = props
  const action = useAction()
  const now = useNow(true, 1000)
  const [title, work, next] = WORK[job.step ?? ''] ?? [
    'Your computer is busy',
    'Your computer works on another step of this basin',
    'Then you can go on here.',
  ]
  const running = job.status === 'running'
  const since = Date.parse((running && job.started_at) || job.created_at)
  const passed = clockText(Math.max(0, (now - since) / 1000))
  const before = jobs.find((each) => each.step === job.step && each.status === 'succeeded')
  const usual = before && secondsOf(before)
  const waiting = jobs.filter((each) => each.status === 'queued' && each.id !== job.id).length
  return (
    <section className="first-steps at-work" aria-labelledby="at-work">
      <h2 id="at-work">{title}</h2>
      <ol>
        <li className="done">
          <h3>
            Sent <small>Done</small>
          </h3>
        </li>
        <li aria-current="step">
          <h3>{work}</h3>
          {running && (
            <p>
              Busy for <strong>{passed}</strong>.
              {usual ? ` The last time took ${clockText(usual)}.` : ''}
            </p>
          )}
          {!running && (
            <p>
              Your computer has to take it first. Waiting for <strong>{passed}</strong>.
            </p>
          )}
        </li>
        <li>
          <h3>Ready</h3>
          <p>{next}</p>
        </li>
      </ol>
      <p role="status" className="sr-only">
        {title}: {running ? 'your computer works on it' : 'waiting for your computer'}
      </p>
      {waiting > 0 && <p>{waiting} more of these wait for their turn.</p>}
      {job.needs_newer_runner ? (
        <MapToolNeeded computers={computers} />
      ) : (
        !running && (
          <Connection
            run={{ ...job, log: [], options: null, progress: null }}
            mine={job.owner_id === user.id}
          />
        )
      )}
      <div className="row-actions">
        <button
          type="button"
          className="button small"
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              await api.cancelRun(job.id)
              reload()
            })
          }
        >
          Cancel
        </button>
        <span className="muted">You do not have to do anything. This page goes on by itself.</span>
      </div>
      <ActionError error={action.error} />
    </section>
  )
}
