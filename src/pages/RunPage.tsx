import { useCallback } from 'react'
import { Link, useParams } from 'react-router'
import { ConfirmButton } from '../components/ConfirmButton'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunStatusBadge } from '../components/RunStatusBadge'
import { api, isActive, resultsUrl, type ModelRunDetail } from '../data/api'
import { useAction } from '../data/useAction'
import { usePolling } from '../data/usePolling'

export function RunPage() {
  const { id = '' } = useParams()
  return (
    <ModelersOnly title="Model run">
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
          {run.status === 'succeeded' && (
            <div className="actions">
              <Link className="button primary" to={`/explorer?run=${encodeURIComponent(id)}`}>
                Open the results
              </Link>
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
  const facts = [
    ['Settings file', run.config_path],
    ['Computer', run.runner],
    ['Requested', time(run.created_at)],
    ['Started', time(run.started_at)],
    ['Ended', time(run.finished_at)],
  ].filter(([, value]) => value)
  return (
    <>
      <p role="status">
        <RunStatusBadge status={run.status} />{' '}
        {run.status === 'queued' && 'It starts when the runner on your computer is on and free.'}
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

const time = (value: string | null) => value && new Date(value).toLocaleString()
