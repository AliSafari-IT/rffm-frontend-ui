import { calibrationOptions, type ModelRunDetail } from '../data/api'
import { OBJECTIVES } from '../data/calibration'
import { amClass, fixed } from '../data/scores'

const STEPS = {
  reference: 'Runs with the values before the calibration',
  sensitivity: 'Sensitivity analysis',
  calibration: 'Calibration',
  validation: 'Check of the calibrated values',
}

/** How far a running calibration is. */
export function CalibrationProgress({ run }: { run: ModelRunDetail }) {
  const { progress } = run
  const options = calibrationOptions(run)
  if (!progress) return <p className="muted">The calibration is getting ready.</p>

  const steps = Object.keys(STEPS).slice(0, options?.budget === 0 ? 2 : 4)
  const { step, done, total, am, objective_value: value } = progress
  const squares = ['sse', 'boxcox', 'boxcox_arima'].includes(options?.objective ?? '')
  return (
    <section className="progress" aria-labelledby="progress">
      <h2 id="progress">
        Step {steps.indexOf(step) + 1} of {steps.length}: {STEPS[step]}
      </h2>
      <progress value={done} max={Math.max(total, 1)} aria-labelledby="progress" />
      <p className="muted">
        {done} of {total} model runs
        {progress.model === 'distributed' && ' with the fully distributed model'}. The runner
        reports about twice a minute.
      </p>
      {step === 'calibration' && value !== null && (
        <>
          <p className="am-value">
            <span>AM of the best run so far</span>
            <strong>{fixed(am, 2)}</strong>
            {am !== null && <em>{amClass(am)}</em>}
          </p>
          <p className="muted">
            Objective: {OBJECTIVES[options?.objective ?? ''] ?? options?.objective},{' '}
            {squares ? (
              <>sum of squares {value.toPrecision(4)} (smaller is better)</>
            ) : (
              <>{fixed(1 - value, 3)} (1 is perfect)</>
            )}
          </p>
        </>
      )}
    </section>
  )
}
