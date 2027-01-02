import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../../data/api'
import { readCalibration, type CalibrationResults } from '../../data/calibration'
import { numberText } from '../../data/studies'
import { useAction } from '../../data/useAction'
import { once, usePolling } from '../../data/usePolling'
import { ActionError } from '../ActionError'

export interface Baseline {
  /** The settings file. */
  config: string
  /** The calibration that made it. null: the model as it was prepared. */
  calibrationId: string | null
}

type Loaded = { id: string; results: CalibrationResults }

/** Which parameters all runs of the experiment have, and how well they are known to work. */
export function BaselineChoice(props: {
  /** The settings file of the prepared model. */
  config: string
  chosen: Baseline
  onChoose: (baseline: Baseline) => void
}) {
  const { config, chosen, onChoose } = props
  const load = useCallback(() => api.calibrationsOf(config), [config])
  const { data: calibrations, error } = usePolling(load, once)
  const action = useAction()
  const [loaded, setLoaded] = useState<Loaded>()
  const choose = (id: string) =>
    void action.run(async () => {
      const results = readCalibration(await api.runResults(id))
      if (!results.calibrated || !results.folder) {
        throw new Error('This calibration has no best values, only a sensitivity analysis.')
      }
      setLoaded({ id, results })
      onChoose({ config: `${results.folder}/calibrated.json`, calibrationId: id })
    })
  return (
    <>
      <fieldset className="options">
        <legend>Parameters of the model</legend>
        {calibrations?.map((run) => (
          <label key={run.id} className="option">
            <input
              type="radio"
              name="baseline"
              checked={chosen.calibrationId === run.id}
              disabled={action.busy}
              onChange={() => choose(run.id)}
            />
            <span>
              <strong>Calibration of {new Date(run.created_at).toLocaleString()}</strong>
              <small>Its best values, with its scores as evidence.</small>
            </span>
          </label>
        ))}
        <label className="option">
          <input
            type="radio"
            name="baseline"
            checked={chosen.calibrationId === null}
            onChange={() => onChoose({ config, calibrationId: null })}
          />
          <span>
            <strong>Not calibrated</strong>
            <small>The first values. The report says that the model was not evaluated.</small>
          </span>
        </label>
      </fieldset>
      {calibrations?.length === 0 && (
        <p className="muted">
          There is no calibration of this model yet. You can go on without one, or{' '}
          <Link to={`/runs/new-calibration?settings=${encodeURIComponent(config)}`}>
            calibrate it first
          </Link>
          .
        </p>
      )}
      {loaded && loaded.id === chosen.calibrationId && <Scores results={loaded.results} />}
      <ActionError error={error || action.error} />
    </>
  )
}

function Scores({ results }: { results: CalibrationResults }) {
  const run = results.runs.filter((each) => each.name === 'calibrated').at(-1)
  if (!run) return null
  const text = (value: number | null | undefined) =>
    value === null || value === undefined ? 'unknown' : numberText(value)
  return (
    <p>
      NSE {text(run.calibration.nse)} and KGE {text(run.calibration.kge)} in the calibration
      {run.validation
        ? `, NSE ${text(run.validation.nse)} and KGE ${text(run.validation.kge)} in the validation.`
        : '. It has no validation period, so nobody knows how well it does in other years.'}
    </p>
  )
}
