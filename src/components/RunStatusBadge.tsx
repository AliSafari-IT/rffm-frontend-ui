import type { RunStatus } from '../data/api'

const LABELS: Record<RunStatus, string> = {
  queued: 'Waiting',
  running: 'Running',
  succeeded: 'Finished',
  failed: 'Failed',
  cancelled: 'Cancelled',
}

export function RunStatusBadge({ status }: { status: RunStatus }) {
  return <span className={`run-status ${status}`}>{LABELS[status]}</span>
}
