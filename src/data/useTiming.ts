import { useEffect, useState } from 'react'
import { api, calibrationOptions, type CalibrationOptions, type ModelRunDetail } from './api'
import { plannedRuns, sumRuns } from './calibration'
import { durationText } from './dates'

interface Earlier {
  distributed: boolean
  runs: number
  seconds: number
}

const runsOf = (options: CalibrationOptions) =>
  sumRuns(plannedRuns(options, options.params?.length ?? 6))

function measured(run: ModelRunDetail): Earlier[] {
  const options = calibrationOptions(run)
  if (!options || !run.started_at || !run.finished_at) return []
  const seconds = (Date.parse(run.finished_at) - Date.parse(run.started_at)) / 1000
  return [{ distributed: options.distributed, runs: runsOf(options), seconds }]
}

/** How long earlier calibrations of this basin took, the newest first. */
function useEarlier(path: string | null) {
  const [earlier, setEarlier] = useState<{ path: string; list: Earlier[] }>()
  useEffect(() => {
    if (!path) return
    let stopped = false
    async function load(basin: string) {
      const runs = await api.runs(0)
      const same = runs.filter(
        (r) => r.type === 'calibrate_basin' && r.status === 'succeeded' && r.config_path === basin,
      )
      const details = await Promise.all(same.slice(0, 5).map((r) => api.run(r.id)))
      if (!stopped) setEarlier({ path: basin, list: details.flatMap(measured) })
    }
    // Without earlier runs the time is not known, and the page says so.
    load(path).catch(() => {})
    return () => {
      stopped = true
    }
  }, [path])
  return earlier?.path === path ? earlier.list : []
}

/**
 * Seconds for this number of model runs. With the check in the full grid, the two slow runs hide
 * the time of the others, so then an earlier calibration must be of about the same size.
 */
export function estimate(earlier: Earlier[], distributed: boolean, runs: number): number | null {
  const same = earlier.filter((e) => e.distributed === distributed && e.runs > 0)
  if (!distributed) {
    const last = same[0]
    return last ? (last.seconds / last.runs) * runs : null
  }
  const last = same.find((e) => Math.abs(e.runs - runs) <= 0.2 * runs)
  return last ? last.seconds : null
}

export function useTimeText(path: string | null, distributed: boolean | null, runs: number | null) {
  const earlier = useEarlier(path)
  if (runs === null || distributed === null) return 'Not known yet.'
  const seconds = estimate(earlier, distributed, runs)
  return seconds === null
    ? 'Not known, because this basin has no earlier calibration to compare with.'
    : `About ${durationText(seconds)}, from your last calibration of this basin.`
}
