import { useEffect, useMemo, useRef, useState } from 'react'
import {
  api,
  ApiError,
  isActive,
  type Computer,
  type InspectionOptions,
  type ModelRun,
} from './api'
import { readInspection, type Inspection } from './inspection'
import { useNow } from './useNow'
import { POLL_MS, usePolling } from './usePolling'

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

type Results = Record<string, Pick<Basin, 'data' | 'suffix' | 'problem'>>

const TRIES = 5

/** The connection may be back a moment later. A damaged file stays damaged. */
async function load(id: string, update: (change: (before: Results) => Results) => void) {
  for (let left = TRIES; left > 0; left--) {
    let result: Results[string]
    let again = false
    try {
      const [file, { options }] = await Promise.all([api.runResults(id), api.run(id)])
      const suffix = (options as InspectionOptions | null)?.validation_suffix ?? null
      result = { data: readInspection(file), suffix }
    } catch (problem) {
      result = { problem: problem instanceof Error ? problem.message : String(problem) }
      again = problem instanceof ApiError && (problem.status === 0 || problem.status >= 500)
    }
    update((before) => ({ ...before, [id]: result }))
    if (!again) return
    await new Promise((resolve) => setTimeout(resolve, POLL_MS))
  }
}

const anyActive = (checks: ModelRun[]) => checks.some(isActive)

/** Every basin that was checked, the last one first, with the result of its last check. */
export function useBasins() {
  const { data: checks, error, reload } = usePolling(api.checks, anyActive)
  const [read, setRead] = useState<Results>({})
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
      asked.current.add(done.id)
      void load(done.id, setRead)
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

/** The linked computers, the one with the last contact first. undefined: not known yet. */
export function useComputers(): Computer[] | undefined {
  // A computer that is switched on later must show up without a reload.
  const { data, error } = usePolling(loadComputers, always)
  // What was true before the connection was lost may no longer be.
  return error ? undefined : data
}

/** null: no computer is linked. undefined: not known yet. */
export function useConnection(): Computer | 'away' | null | undefined {
  const computers = useComputers()
  const now = useNow(true)
  if (!computers) return undefined
  const [last] = computers
  if (!last) return null
  return isConnected(last, now) ? last : 'away'
}

const seen = (computer: Computer) => Date.parse(computer.last_seen_at ?? '') || 0
const loadComputers = async () => (await api.computers()).sort((a, b) => seen(b) - seen(a))

const always = () => true
