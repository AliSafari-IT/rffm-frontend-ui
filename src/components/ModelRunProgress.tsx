import { isFloodRun, modelRunProgress, type ModelRunDetail } from '../data/api'
import { clockText } from '../data/dates'
import { useNow } from '../data/useNow'

const STAGES = [
  {
    step: 'reading',
    name: 'Read the input',
    about: 'Your computer reads the maps and the tables.',
  },
  {
    step: 'simulation',
    name: 'Calculate the flow',
    about: 'The model goes through the basin, part by part, over all years.',
  },
  {
    step: 'writing',
    name: 'Write the results',
    about: 'Your computer writes the results and sends them to this page.',
  },
] as const

const FLOOD_ABOUT: Partial<Record<string, string>> = {
  simulation: 'The model lets the river flow over the ground, a few seconds at a time.',
}

/** Newer models report within this time. */
const SILENT_MS = 40_000

/** Which stage a single model run is in, how far it is, and how long it still takes. */
export function ModelRunProgress({ run }: { run: ModelRunDetail }) {
  const going = run.status === 'running'
  const now = useNow(going, 1000)
  const progress = modelRunProgress(run)
  if (run.status === 'queued' || !run.started_at) return null

  const started = Date.parse(run.started_at)
  const used = ((run.finished_at ? Date.parse(run.finished_at) : now) - started) / 1000
  const finished = run.status === 'succeeded'
  const at = progress ? STAGES.findIndex(({ step }) => step === progress.step) : 0
  // A model that is too old for this tells nothing.
  const silent = !progress && (!going || now - started > SILENT_MS)
  const left =
    progress?.step === 'writing'
      ? 'Almost ready'
      : progress?.seconds_left != null
        ? clockText(progress.seconds_left)
        : 'Not known yet'

  return (
    <section aria-labelledby="progress">
      <h2 id="progress">
        {finished
          ? 'What your computer did'
          : !going
            ? 'How far it came'
            : silent
              ? 'The model is running'
              : `Step ${at + 1} of ${STAGES.length}: ${STAGES[at]?.name}`}
      </h2>
      {going && !silent && (
        <p>{(isFloodRun(run) && progress && FLOOD_ABOUT[progress.step]) || STAGES[at]?.about}</p>
      )}
      {silent && going && (
        <p>
          <progress aria-label="The model is running" /> The model on this computer is too old to
          tell how far it is. Update the model and the runner to see the stage, the progress and the
          time left.
        </p>
      )}
      {!silent && (
        <ol className="progress-steps">
          {STAGES.map(({ step, name }, i) => {
            const done = finished || i < at
            const here = i === at && !finished
            const percent = here && step === 'simulation' ? (progress?.done ?? 0) : done ? 100 : 0
            // How long reading and writing take is not known beforehand.
            const moving = here && going && step !== 'simulation'
            return (
              <li key={step} aria-current={here && going ? 'step' : undefined}>
                <progress {...(!moving && { value: percent })} max={100} aria-label={name} />
                <strong>{name}</strong>
                <span>
                  {done
                    ? 'Done'
                    : !here
                      ? going
                        ? 'Not started'
                        : 'Not reached'
                      : step === 'simulation'
                        ? `${percent}%`
                        : going
                          ? 'Going on'
                          : 'Not finished'}
                </span>
              </li>
            )
          })}
        </ol>
      )}
      <dl className="facts">
        <div>
          <dt>Time used</dt>
          <dd>{clockText(used)}</dd>
        </div>
        {going && !silent && (
          <div>
            <dt>Time left, about</dt>
            <dd>{left}</dd>
          </div>
        )}
        {progress?.model && (
          <div>
            <dt>Variant</dt>
            <dd>{progress.model === 'semi' ? 'Semi-distributed' : 'Fully distributed'}</dd>
          </div>
        )}
      </dl>
    </section>
  )
}
