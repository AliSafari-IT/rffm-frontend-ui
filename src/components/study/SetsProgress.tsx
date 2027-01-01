import { modelRunProgress, type ModelRunDetail } from '../../data/api'
import { clockText } from '../../data/dates'
import { useNow } from '../../data/useNow'

/** How many of the runs of a job with many parameter sets are done. */
export function SetsProgress({ run }: { run: ModelRunDetail }) {
  const going = run.status === 'running'
  const now = useNow(going, 1000)
  if (run.status === 'queued' || !run.started_at) return null
  const progress = modelRunProgress(run)
  const used =
    ((run.finished_at ? Date.parse(run.finished_at) : now) - Date.parse(run.started_at)) / 1000
  const { done = 0, total = 0 } = progress ?? {}
  return (
    <section aria-labelledby="progress">
      <h2 id="progress">{going ? 'Your computer runs the sets' : 'What your computer did'}</h2>
      <p>
        <progress
          value={total ? done : undefined}
          max={total || 1}
          aria-label="Runs that are done"
        />{' '}
        {total ? `${done} of ${total} runs` : 'Checking the input'}
      </p>
      <dl className="facts">
        <div>
          <dt>Time used</dt>
          <dd>{clockText(used)}</dd>
        </div>
        {going && done > 0 && (
          <div>
            <dt>Time left, about</dt>
            <dd>{clockText((used / done) * (total - done))}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}
