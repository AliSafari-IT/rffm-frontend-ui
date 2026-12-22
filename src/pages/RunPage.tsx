import { useCallback } from 'react'
import { Link, useParams } from 'react-router'
import { CalibrationProgress } from '../components/CalibrationProgress'
import { CalibrationResult } from '../components/CalibrationResult'
import { ConfirmButton } from '../components/ConfirmButton'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunStatusBadge } from '../components/RunStatusBadge'
import {
  api,
  calibrationOptions,
  isActive,
  resultsUrl,
  RUN_TYPES,
  type DatePeriod,
  type ModelRunDetail,
} from '../data/api'
import { METHODS, OBJECTIVES } from '../data/calibration'
import { periodText } from '../data/dates'
import { useAction } from '../data/useAction'
import { usePolling } from '../data/usePolling'

export function RunPage() {
  const { id = '' } = useParams()
  return (
    <ModelersOnly title="Run">
      {() => (
        <>
          <p>
            <Link to="/runs">All runs</Link>
          </p>
          <Run key={id} id={id} />
        </>
      )}
    </ModelersOnly>
  )
}

function Run({ id }: { id: string }) {
  const load = useCallback(() => api.run(id), [id])
  const { data: run, error, reload } = usePolling(load, isActive)
  const cancel = useAction()
  const problem = cancel.error || error
  const calibration = run?.type === 'calibrate_basin'

  return (
    <>
      {problem && (
        <p role="alert" className="error">
          {problem}
        </p>
      )}
      {run ? (
        <>
          <Facts run={run} />
          {calibration && run.status === 'running' && <CalibrationProgress run={run} />}
          {isActive(run) && (
            <ConfirmButton
              label="Cancel the run"
              question="The model stops within half a minute, without results."
              yes="Yes, cancel"
              no="Keep it running"
              busy={cancel.busy}
              onConfirm={() =>
                void cancel.run(async () => {
                  await api.cancelRun(id)
                  reload()
                })
              }
            />
          )}
          {calibration && run.status === 'succeeded' && <CalibrationResult id={id} />}
          {run.status === 'succeeded' && (
            <div className="actions">
              {run.type === 'run_package' && (
                <Link className="button primary" to={`/explorer?run=${encodeURIComponent(id)}`}>
                  Open the results
                </Link>
              )}
              <a className="button" href={resultsUrl(id)} download>
                Download the results file
              </a>
            </div>
          )}
          {run.log.length > 0 && (
            <>
              <h2 id="log">Last lines of the log</h2>
              <pre className="code" tabIndex={0} role="region" aria-labelledby="log">
                {run.log.join('\n')}
              </pre>
            </>
          )}
        </>
      ) : (
        !error && <p role="status">Loading…</p>
      )}
    </>
  )
}

function Facts({ run }: { run: ModelRunDetail }) {
  const options = calibrationOptions(run)
  const calibrates = options !== null && options.budget > 0
  const facts = [
    ['Type', RUN_TYPES[run.type]],
    ['Settings file', run.config_path],
    ['Computer', run.runner],
    ['Objective', calibrates && OBJECTIVES[options.objective]],
    ['Method', calibrates && METHODS[options.method]],
    ['Calibration period', options?.calibration && period(options.calibration)],
    ['Validation period', options?.calibration && period(options.validation)],
    [
      'Parameters',
      options?.params?.map((name) => name + limits(options.ranges?.[name])).join('; '),
    ],
    ['Random start number', options?.seed != null && String(options.seed)],
    ['Model runs', options && (options.budget || 'Sensitivity analysis only')],
    ['Requested', time(run.created_at)],
    ['Started', time(run.started_at)],
    ['Ended', time(run.finished_at)],
  ].filter((fact): fact is [string, string | number] => Boolean(fact[1]))
  return (
    <>
      <p role="status">
        <RunStatusBadge status={run.status} />{' '}
        {run.status === 'queued' &&
          (run.needs_newer_runner
            ? 'It waits for a newer runner. Update the runner on your computer.'
            : 'It starts when the runner on your computer is on and free.')}
      </p>
      {run.error && <p className="note error">{run.error}</p>}
      <dl className="facts">
        {facts.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  )
}

const period = (value: DatePeriod | null | undefined) =>
  value ? periodText(value.start, value.end) : 'None'
const limits = (range: { lower: number; upper: number } | undefined) =>
  range ? `: ${range.lower} to ${range.upper}` : ''
const time = (value: string | null) => value && new Date(value).toLocaleString()
