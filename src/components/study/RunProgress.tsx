import { useCallback } from 'react'
import { api, isActive, modelRunProgress, type ModelRunDetail } from '../../data/api'
import { clockText } from '../../data/dates'
import type { Experiment } from '../../data/studies'
import { useNow } from '../../data/useNow'
import { usePolling } from '../../data/usePolling'

const STAGES: Record<string, string> = {
  reading: 'Reading the maps and tables',
  simulation: 'Calculating the flow',
  writing: 'Writing the results',
}

const seconds = (from: string, to: string | number) =>
  ((typeof to === 'number' ? to : Date.parse(to)) - Date.parse(from)) / 1000

/** How long a whole run takes here: as the last one that finished, or as this one goes now. */
function usualTime(experiment: Experiment, used: number, left: number | null): number | null {
  const done = experiment.members.flatMap(({ run }) =>
    run?.status === 'succeeded' && run.started_at && run.finished_at
      ? [seconds(run.started_at, run.finished_at)]
      : [],
  )
  return done.at(-1) ?? (left === null ? null : used + left)
}

/** How far the run is that goes on now, and when all runs of the experiment are ready. */
export function RunProgress({ id, experiment }: { id: string; experiment: Experiment }) {
  const load = useCallback(() => api.run(id), [id])
  const { data: run } = usePolling<ModelRunDetail>(load, isActive)
  const now = useNow(true, 1000)
  if (!run?.started_at || run.status !== 'running') return null

  const progress = modelRunProgress(run)
  const used = Math.max(0, seconds(run.started_at, now))
  const left = progress?.step === 'writing' ? 0 : (progress?.seconds_left ?? null)
  const counted = progress?.step === 'simulation'
  const waiting = experiment.members.filter((member) => member.run?.status === 'queued').length
  const usual = usualTime(experiment, used, left)
  // Before the model can tell, the time of an earlier run is the best guess.
  const rest = left ?? (usual === null ? null : Math.max(0, usual - used))
  return (
    <div className="run-progress">
      <progress
        {...(counted && { value: progress.done })}
        max={100}
        aria-label="Progress of this run"
      />
      <p>
        <strong>
          {STAGES[progress?.step ?? 'reading'] ?? 'Working'}
          {counted && `: ${progress.done}%`}
        </strong>
        <br />
        <small className="muted">
          Busy for {clockText(used)}.{' '}
          {progress?.step === 'writing'
            ? 'Almost ready.'
            : rest !== null && rest > 0
              ? `About ${clockText(rest)} left.`
              : 'The time left is not known yet.'}
          {waiting > 0 &&
            rest !== null &&
            usual !== null &&
            ` With the ${waiting === 1 ? 'run' : `${waiting} runs`} that ${waiting === 1 ? 'waits' : 'wait'}: about ${clockText(rest + waiting * usual)}.`}
        </small>
      </p>
    </div>
  )
}
