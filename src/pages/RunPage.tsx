import { useCallback } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import { CalibrationProgress, SearchCharts } from '../components/CalibrationProgress'
import { CalibrationResult } from '../components/CalibrationResult'
import { Connection } from '../components/Connection'
import { ModelRunProgress } from '../components/ModelRunProgress'
import { SetsProgress } from '../components/study/SetsProgress'
import { ConfirmButton } from '../components/ConfirmButton'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunAlerts } from '../components/RunAlerts'
import { RunFailure } from '../components/RunFailure'
import { RunStatusBadge } from '../components/RunStatusBadge'
import {
  api,
  calibrationOptions,
  folderOf,
  isActive,
  isFloodRun,
  isModelRun,
  modelName,
  projectLink,
  resultsPage,
  resultsUrl,
  RUN_TYPES,
  searchProgress,
  type DatePeriod,
  type ModelRunDetail,
  type RunConfig,
  type User,
} from '../data/api'
import { METHODS, OBJECTIVES, runsAfterStop } from '../data/calibration'
import { periodText } from '../data/dates'
import { useAction } from '../data/useAction'
import { usePolling } from '../data/usePolling'

export function RunPage() {
  const { id = '' } = useParams()
  return (
    <ModelersOnly title="Run">
      {(user) => (
        <>
          <p>
            <Link to="/runs">All runs</Link>
          </p>
          <Run key={id} id={id} user={user} />
        </>
      )}
    </ModelersOnly>
  )
}

function Run({ id, user }: { id: string; user: User }) {
  const load = useCallback(() => api.run(id), [id])
  const { data: run, error, reload } = usePolling(load, isActive)
  const calibration = run?.type === 'calibrate_basin'
  if (run?.type === 'map_step') {
    return <Navigate to={projectLink(run.config_path)} replace />
  }

  return (
    <>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {run ? (
        <>
          <Status run={run} />
          <RunAlerts run={run} />
          {isActive(run) && <Connection run={run} mine={run.owner_id === user.id} />}
          {isModelRun(run) &&
            (run.parameter_sets ? <SetsProgress run={run} /> : <ModelRunProgress run={run} />)}
          {!calibration && <Facts run={run} />}
          {calibration && <CalibrationProgress run={run} />}
          {isActive(run) && <EndRun run={run} reload={reload} />}
          {calibration && run.status === 'succeeded' && (
            <CalibrationResult id={id} stopAsked={run.stop_requested} />
          )}
          {calibration && <SearchCharts run={run} />}
          {calibration && (
            <details className="all-settings" open={run.status === 'queued'}>
              <summary>All settings of this calibration</summary>
              <Facts run={run} />
            </details>
          )}
          {calibration && !isActive(run) && (
            <p>
              <Link
                className="button"
                to={`/runs/new-calibration?settings=${encodeURIComponent(run.config_path)}`}
              >
                Set up another calibration
              </Link>
            </p>
          )}
          {run.status === 'succeeded' && (
            <div className="actions">
              {isModelRun(run) && (
                <Link className="button primary" to={resultsPage(run)}>
                  {isFloodRun(run)
                    ? 'Open the flood map'
                    : run.parameter_sets
                      ? 'See the effects'
                      : 'Open the results'}
                </Link>
              )}
              <a className="button" href={resultsUrl(id)} download>
                Download the results file
              </a>
            </div>
          )}
          {run.log.length > 0 && (
            <>
              <h2 id="log">
                {run.status === 'failed' ? 'Technical log, last lines' : 'Last lines of the log'}
              </h2>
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
    ['Model', isModelRun(run) && modelName(run)],
    [isFloodRun(run) ? 'Flood model' : 'Settings file', run.config_path],
    ['River flow', isFloodRun(run) && flowOf(run.options as RunConfig | null)],
    ['Parameter sets', run.parameter_sets],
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
    <dl className="facts">
      {facts.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  )
}

/** Both ways to end a run before its time. Only the first one gives a result. */
function EndRun({ run, reload }: { run: ModelRunDetail; reload: () => void }) {
  const action = useAction()
  const options = calibrationOptions(run)
  const left = options && runsAfterStop(options, options.params?.length ?? 6)
  const send = (request: (id: string) => Promise<unknown>) => () =>
    void action.run(async () => {
      await request(run.id)
      reload()
    })
  return (
    <>
      {run.stop_requested && searchProgress(run)?.step === 'calibration' && (
        <p className="note" role="status">
          <strong>The search stops and keeps its best values.</strong> Your computer hears it within
          half a minute and lets the run that is going on end. About {left} final runs follow, and
          then you get the result.
        </p>
      )}
      {action.error && (
        <p role="alert" className="error">
          {action.error}
        </p>
      )}
      <div className="actions">
        {run.can_stop && (
          <ConfirmButton
            label="Stop and keep the best values"
            question={`The search ends after the run that is going on. About ${left} final runs follow, and then you get a normal result.`}
            yes="Yes, stop and keep"
            no="Continue the search"
            busy={action.busy}
            onConfirm={send(api.stopSearch)}
          />
        )}
        <ConfirmButton
          label="Cancel the run"
          question="The model stops within half a minute, without results."
          yes="Yes, cancel"
          no="Keep it running"
          busy={action.busy}
          onConfirm={send(api.cancelRun)}
        />
      </div>
    </>
  )
}

function Status({ run }: { run: ModelRunDetail }) {
  return (
    <>
      <p role="status">
        <RunStatusBadge status={run.status} />{' '}
        {run.type === 'calibrate_basin' &&
          `${RUN_TYPES[run.type]} of ${folderOf(run.config_path)}${run.runner ? ` on ${run.runner}` : ''}. `}
      </p>
      <RunFailure run={run} />
    </>
  )
}

const flowOf = (config: RunConfig | null) =>
  config?.boundaries
    ?.filter(({ type }) => type !== 'water_level')
    .map((flow) =>
      flow.type === 'inflow_file'
        ? flow.path
        : `${flow.name}: ${flow.value == null ? flow.path : `${flow.value} m³/s`}`,
    )
    .join('; ')
const period = (value: DatePeriod | null | undefined) =>
  value ? periodText(value.start, value.end) : 'None'
const limits = (range: { lower: number; upper: number } | undefined) =>
  range ? `: ${range.lower} to ${range.upper}` : ''
const time = (value: string | null) => value && new Date(value).toLocaleString()
