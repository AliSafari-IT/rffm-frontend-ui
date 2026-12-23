import { calibrationOptions, searchProgress, type ModelRunDetail } from '../data/api'
import { OBJECTIVE_CHOICES, OBJECTIVES } from '../data/calibration'
import { durationText } from '../data/dates'
import { amClass, fixed } from '../data/scores'
import { secondsLeft, stages } from '../data/search'
import { useNow } from '../data/useNow'
import { ParameterRanges } from './ParameterRanges'
import { ScoreChart } from './ScoreChart'
import { SensitivityBars } from './SensitivityBars'
import { FlowOfBestRun } from './setup/MonthlyCharts'

const STEPS = {
  reference: 'Your computer runs the model with the values you have now.',
  sensitivity: 'Your computer changes one parameter at a time, to see which ones matter.',
  calibration: 'Your computer searches for the best parameter values.',
  validation: 'Your computer runs the best values over all years, also those for validation.',
}

const SQUARES = ['sse', 'boxcox', 'boxcox_arima']

/** How far a calibration is, or how far it came. */
export function CalibrationProgress({ run }: { run: ModelRunDetail }) {
  const now = useNow(run.status === 'running')
  const options = calibrationOptions(run)
  const progress = searchProgress(run)
  if (!options) return null
  const going = run.status === 'running'
  if (!progress) {
    return going ? <p className="muted">The calibration is getting ready.</p> : null
  }
  const steps = stages(options, run)
  const at = steps.findIndex((s) => s.step === progress.step)
  const started = run.started_at ? Date.parse(run.started_at) : null
  const ended = run.finished_at ? Date.parse(run.finished_at) : now
  const left = secondsLeft(options, run, now)
  return (
    <section aria-labelledby="progress">
      <h2 id="progress">
        {going
          ? `Step ${at + 1} of ${steps.length}: ${steps[at]?.name ?? ''}`
          : run.status === 'succeeded'
            ? 'What your computer did'
            : 'How far it came'}
      </h2>
      {going && <p>{STEPS[progress.step]}</p>}
      <ol className="progress-steps">
        {steps.map(({ step, name, done, total }) => (
          <li key={step} aria-current={going && step === progress.step ? 'step' : undefined}>
            <progress value={done} max={Math.max(total, 1)} aria-label={name} />
            <strong>{name}</strong>
            <span>
              {done} of {total} {total === 1 ? 'run' : 'runs'}
            </span>
          </li>
        ))}
      </ol>
      <dl className="facts">
        {started !== null && (
          <div>
            <dt>Time used</dt>
            <dd>{durationText((ended - started) / 1000)}</dd>
          </div>
        )}
        {going && (
          <div>
            <dt>Time left, about</dt>
            <dd>{left === null ? 'Not known yet' : durationText(left)}</dd>
          </div>
        )}
      </dl>
      {going && progress.step === 'calibration' && progress.objective_value !== null && (
        <p className="am-value">
          <span>AM of the best run so far, calibration years</span>
          <strong>{fixed(progress.am, 2)}</strong>
          {progress.am !== null && <em>{amClass(progress.am)}</em>}
        </p>
      )}
      {going && (
        <p className="muted">
          {progress.step === 'calibration' &&
            options.objective !== 'am' &&
            progress.objective_value !== null && (
              <>
                {OBJECTIVES[options.objective] ?? options.objective}:{' '}
                {SQUARES.includes(options.objective)
                  ? `${progress.objective_value.toPrecision(4)} (smaller is better). `
                  : `${fixed(1 - progress.objective_value, 3)} (1 is perfect). `}
              </>
            )}
          {progress.model === 'distributed' && 'This step uses the fully distributed model. '}
          Your computer reports about twice a minute.
        </p>
      )}
    </section>
  )
}

/** The charts of the search. All of them are about the calibration years. */
export function SearchCharts({ run }: { run: ModelRunDetail }) {
  const options = calibrationOptions(run)
  const { scores } = run
  const progress = searchProgress(run)
  if (!options || !progress) return null
  const objective = OBJECTIVE_CHOICES.find((o) => o.key === options.objective)
  const { best_parameters: best, monthly, sensitivity } = progress
  const values = Object.entries(best ?? {}).flatMap(([name, value]) => {
    const range = options.ranges?.[name]
    return range ? [{ name, value, range: [range.lower, range.upper] as [number, number] }] : []
  })
  const finished = run.status === 'succeeded'
  return (
    <>
      <div className="search-charts">
        {scores && scores.length > (progress.scores_from ?? 0) && (
          <section>
            <h2>{finished ? 'How the search went' : 'Is the search still improving?'}</h2>
            <p>
              Each dot is one model run. The line is the best so far. Lower is better.{' '}
              {objective && <span className="formula">{objective.formula}</span>}
            </p>
            <ScoreChart run={run} />
          </section>
        )}
        {values.length > 0 && !finished && (
          <section>
            <h2>Where are the best values in their ranges?</h2>
            <p>A dot that stays at an end can mean that the range is too narrow.</p>
            <ParameterRanges values={values} />
          </section>
        )}
      </div>
      {monthly && !finished && (
        <section>
          <h2>Measured flow and the best run</h2>
          <p>Monthly means of the calibration years.</p>
          <FlowOfBestRun flow={monthly} />
        </section>
      )}
      {sensitivity && !finished && (
        <section>
          <h2>Which parameters matter most?</h2>
          <SensitivityBars
            data={sensitivity
              .map(({ name, am }) => ({ name, effect: am }))
              .sort((a, b) => (b.effect ?? 0) - (a.effect ?? 0))}
          />
        </section>
      )}
    </>
  )
}
