import { useMemo, useState } from 'react'
import { api } from '../../data/api'
import { readBundle } from '../../data/resultsFile'
import type { ModelResults } from '../../data/sampleRuns'
import { momentText, type Analysis, type PointComparison } from '../../data/studies'
import { useAction } from '../../data/useAction'
import { ActionError } from '../ActionError'
import { Hydrograph } from '../Hydrograph'

export const BASELINE_COLOR = '#0b6e99'
export const ALTERNATIVE_COLOR = '#d9822b'

const AROUND_MS = 3 * 24 * 3600 * 1000
/** Times without a zone, all read in the same way. */
const ms = (time: string) =>
  Date.parse(`${time.slice(0, 16).replace(' ', 'T').padEnd(16, 'T00:00')}Z`)

/** The flow of the baseline and one alternative, of the whole period or around one flood. */
export function FlowOfRuns(props: { analysis: Analysis; point: PointComparison; other: number }) {
  const { analysis, point, other } = props
  const { busy, error, run } = useAction()
  const [read, setRead] = useState<Record<string, ModelResults>>({})
  const [flood, setFlood] = useState(-1)
  const [base, alternative] = [analysis.runs[0], analysis.runs[other]]
  const [first, second] = [read[base?.job_id ?? ''], read[alternative?.job_id ?? '']]
  const windows = point.events.windows
  const window = windows[flood]
  const from = window ? ms(window.start) - AROUND_MS : ms(point.period.start)
  const until = window ? ms(window.end) + AROUND_MS : ms(point.period.end)
  const chart = useMemo(() => {
    if (!first || !second) return null
    const keep = first.time.flatMap((time, i) => (ms(time) >= from && ms(time) <= until ? [i] : []))
    const flow = (results: ModelResults) => {
      const q =
        point.subbasin === null
          ? results.runs[0]?.series.q
          : results.gauges?.find((gauge) => gauge.name === point.name)?.q
      return keep.map((i) => q?.[i] ?? null)
    }
    return {
      time: keep.map((i) => first.time[i]!),
      rain: keep.map((i) => first.rain_mm[i]!),
      flows: [flow(first), flow(second)] as const,
    }
  }, [first, second, from, until, point])
  if (!base || !alternative) return null
  const load = () =>
    void run(async () => {
      const ids = [base.job_id, alternative.job_id].filter((id) => !read[id])
      const found = await Promise.all(ids.map((id) => api.runResults(id)))
      setRead({ ...read, ...Object.fromEntries(ids.map((id, i) => [id, readBundle(found[i])])) })
    })
  if (!chart) {
    return (
      <>
        <button type="button" className="button" disabled={busy} onClick={load}>
          {busy ? 'Loading…' : 'Show the flow of both runs'}
        </button>
        <ActionError error={error} />
      </>
    )
  }
  return (
    <>
      <div className="start-form">
        <label>
          Period
          <select value={flood} onChange={({ target }) => setFlood(Number(target.value))}>
            <option value={-1}>All of it</option>
            {windows.map(({ start }, i) => (
              <option key={start} value={i}>
                Flood of {momentText(start)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Hydrograph
        title={`Flow of ${base.title} and ${alternative.title}`}
        stepName="Time"
        time={chart.time}
        rain={chart.rain}
        lines={[
          { id: 'baseline', label: base.title, values: chart.flows[0], color: BASELINE_COLOR },
          {
            id: 'alternative',
            label: alternative.title,
            values: chart.flows[1],
            color: ALTERNATIVE_COLOR,
            dashed: true,
          },
        ]}
      />
    </>
  )
}
