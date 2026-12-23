import { useCallback, useState } from 'react'
import { Link } from 'react-router'
import { api, folderOf, type Computer, type ModelRunDetail } from '../data/api'
import { clockText } from '../data/dates'
import { isConnected, useComputers } from '../data/useBasins'
import { useNow } from '../data/useNow'
import { usePolling } from '../data/usePolling'

const RESTART = 'systemctl --user restart rffm-runner'
const LOG = 'journalctl --user -u rffm-runner -n 20'

/** Is there contact with the computer that runs the model, and if not, what to do about it? */
export function Connection({ run, mine }: { run: ModelRunDetail; mine: boolean }) {
  const computers = useComputers()
  const now = useNow(true, 1000)
  const waits = run.status === 'queued'

  // An admin can look at the run of somebody else, but not at their computers.
  if (!mine) {
    return waits ? <p>It starts when the runner of its owner is on and free.</p> : null
  }
  if (waits && run.needs_newer_runner) {
    return (
      <p role="status" className="note">
        <strong>It waits for a newer runner.</strong> Update the runner on your computer.
      </p>
    )
  }
  if (!computers) return null
  const last = computers.find((computer) => computer.name === run.runner) ?? computers[0]
  if (!last) {
    return (
      <p role="status" className="note">
        <strong>No computer is linked.</strong> Models run on your own computer.{' '}
        <Link to="/account">Link a computer</Link>, and the run starts by itself.
      </p>
    )
  }
  if (isConnected(last, now)) {
    return (
      <>
        <p className="connection">
          <span className="done">{last.name} is connected.</span>{' '}
          <span className="muted">Last contact {ago(last, now)}.</span>
        </p>
        {waits && <Queue run={run} />}
      </>
    )
  }
  return (
    <div className="note">
      <p role="status">
        <strong>
          {run.attempts > 0
            ? 'The connection with your computer was lost.'
            : 'Your computer is not connected.'}
        </strong>{' '}
        {last.last_seen_at
          ? `Last contact with ${last.name}: ${ago(last, now)}.`
          : `${last.name} was linked, but it has never made contact.`}{' '}
        {run.attempts > 0
          ? 'The run goes on when it is back. If the runner was stopped, the run starts again from the beginning.'
          : 'The run starts by itself when it is back.'}
      </p>
      <p>What you can do:</p>
      <ol>
        <li>Switch the computer on, sign in, and check that it is online.</li>
        <li>
          Start the runner again, on Linux with the command below. This is also needed after you
          linked the computer again and saved a new token.
          <Command text={RESTART} />
        </li>
        <li>
          Still not connected after a minute? See what the runner says.
          <Command text={LOG} />
        </li>
      </ol>
    </div>
  )
}

function Queue({ run }: { run: ModelRunDetail }) {
  const load = useCallback(() => api.runs(0), [])
  const { data: runs } = usePolling(load, always)
  const other = runs?.find(
    (r) => r.status === 'running' && r.owner_id === run.owner_id && r.id !== run.id,
  )
  if (!other) return <p>The run starts within a few seconds.</p>
  return (
    <p>
      Your computer is busy with <Link to={`/runs/${other.id}`}>{folderOf(other.config_path)}</Link>
      . This run starts after that.
    </p>
  )
}

function Command({ text }: { text: string }) {
  const [copied, setCopied] = useState(false)
  const copy = () =>
    navigator.clipboard.writeText(text).then(
      () => setCopied(true),
      () => {},
    )
  return (
    <span className="command">
      <code>{text}</code>
      <button type="button" className="button small" onClick={() => void copy()}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </span>
  )
}

const always = () => true

function ago(computer: Computer, now: number) {
  const seconds = Math.max(0, (now - Date.parse(computer.last_seen_at ?? '')) / 1000)
  if (seconds < 3600) return `${clockText(seconds)} ago`
  return new Date(computer.last_seen_at ?? '').toLocaleString()
}
