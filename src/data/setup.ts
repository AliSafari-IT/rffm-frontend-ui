/** What the modeler chose for a new calibration. It stays in this browser until the start. */
import { useCallback, useState } from 'react'
import type { Finding, Inspection } from './inspection'

export interface Setup {
  /** The settings file of the basin. null: not chosen yet. */
  path: string | null
  /** true: also check in the full grid. null: not chosen yet. */
  distributed: boolean | null
  /** The warnings that the modeler has seen and accepts, for this state of the data only. */
  accepted: { fingerprint: string; keys: string[] }
}

// Nothing is chosen for the modeler.
export const EMPTY: Setup = {
  path: null,
  distributed: null,
  accepted: { fingerprint: '', keys: [] },
}

export const MODELS = [
  {
    distributed: false,
    name: 'Semi-distributed',
    about: 'The search uses averages per sub-basin. This is the fast model.',
  },
  {
    distributed: true,
    name: 'Semi-distributed, checked in the full grid',
    about:
      'The same search. The values before and after are also run with every grid cell. This adds 2 runs, which can be slow.',
  },
]

export const accepts = (setup: Setup, data: Inspection, finding: Finding) =>
  setup.accepted.fingerprint === data.fingerprint && setup.accepted.keys.includes(finding.key)

export function toggleAccepted(setup: Setup, data: Inspection, finding: Finding): Setup {
  const keys = setup.accepted.fingerprint === data.fingerprint ? setup.accepted.keys : []
  return {
    ...setup,
    accepted: {
      fingerprint: data.fingerprint,
      keys: keys.includes(finding.key)
        ? keys.filter((key) => key !== finding.key)
        : [...keys, finding.key],
    },
  }
}

/** What still stands in the way in the input data. */
export function openFindings(setup: Setup, data: Inspection) {
  const errors = data.findings.filter((f) => f.severity === 'error').length
  const warnings = data.findings.filter(
    (f) => f.severity === 'warning' && !accepts(setup, data, f),
  ).length
  return { errors, warnings }
}

function read(key: string): Setup {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null')
    if (typeof saved !== 'object' || saved === null) return EMPTY
    const { path, distributed, accepted } = saved as Partial<Record<keyof Setup, unknown>>
    const { fingerprint, keys } = (accepted ?? {}) as { fingerprint?: unknown; keys?: unknown }
    return {
      path: typeof path === 'string' ? path : null,
      distributed: typeof distributed === 'boolean' ? distributed : null,
      accepted:
        typeof fingerprint === 'string' && Array.isArray(keys)
          ? { fingerprint, keys: keys.filter((k) => typeof k === 'string') }
          : EMPTY.accepted,
    }
  } catch {
    return EMPTY // nothing saved, or this browser does not allow it
  }
}

/** The choices of this person, kept through a reload of the page. */
export function useSetup(userId: string) {
  const key = `rffm.calibration.${userId}`
  const [setup, setSetup] = useState(() => read(key))
  const change = useCallback(
    (update: (before: Setup) => Setup) =>
      setSetup((before) => {
        const next = update(before)
        try {
          localStorage.setItem(key, JSON.stringify(next))
        } catch {
          // The page works without it; only a reload then starts again.
        }
        return next
      }),
    [key],
  )
  return { setup, change }
}
