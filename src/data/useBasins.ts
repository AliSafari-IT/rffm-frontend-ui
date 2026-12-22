import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { api, isActive, type Computer, type InspectionOptions, type ModelRun } from './api'
import { readInspection, type Inspection } from './inspection'
import { usePolling } from './usePolling'

/** A basin is known by its settings file, once its input data was checked. */
export interface Basin {
  path: string
  /** The newest check, whatever became of it. */
  latest: ModelRun
  /** The newest check that is finished. */
  done?: ModelRun
  data?: Inspection
  /** The ending of the second set of tables that was checked too. */
  suffix?: string | null
  /** Why the finished check cannot be shown. */
  problem?: string
}

const anyActive = (checks: ModelRun[]) => checks.some(isActive)

/** Every basin that was checked, the last one first, with the result of its last check. */
export function useBasins() {
  const { data: checks, error, reload } = usePolling(api.checks, anyActive)
  const [read, setRead] = useState<Record<string, Pick<Basin, 'data' | 'suffix' | 'problem'>>>({})
  const asked = useRef(new Set<string>())

  const known = useMemo(() => {
    const basins = new Map<string, Basin>()
    for (const check of checks ?? []) {
      const basin = basins.get(check.config_path) ?? { path: check.config_path, latest: check }
      if (check.status === 'succeeded') basin.done ??= check
      basins.set(check.config_path, basin)
    }
    return [...basins.values()]
  }, [checks])

  useEffect(() => {
    for (const { done } of known) {
      if (!done || asked.current.has(done.id)) continue
      const { id } = done
      asked.current.add(id)
      Promise.all([api.runResults(id), api.run(id)])
        .then(([file, { options }]) => ({
          data: readInspection(file),
          suffix: (options as InspectionOptions | null)?.validation_suffix ?? null,
        }))
        .catch((problem: unknown) => ({
          problem: problem instanceof Error ? problem.message : String(problem),
        }))
        .then((result) => setRead((before) => ({ ...before, [id]: result })))
    }
  }, [known])

  const basins = useMemo(
    () => known.map((basin) => ({ ...basin, ...(basin.done && read[basin.done.id]) })),
    [known, read],
  )
  return { basins, loaded: checks !== undefined, error, reload }
}

const CONNECTED_MS = 2 * 60 * 1000

/** A computer reports every few seconds, also while it works. */
export const isConnected = (computer: Computer, now: number) =>
  computer.last_seen_at !== null && now - Date.parse(computer.last_seen_at) < CONNECTED_MS

/** null: no computer is linked. undefined: not known yet. */
export function useConnection(): Computer | 'away' | null | undefined {
  const load = useCallback(async () => {
    const computers = await api.computers()
    if (computers.length === 0) return null
    return computers.find((computer) => isConnected(computer, Date.now())) ?? 'away'
  }, [])
  // A computer that is switched on later must show up without a reload.
  const { data } = usePolling(load, always)
  return data
}

const always = () => true
