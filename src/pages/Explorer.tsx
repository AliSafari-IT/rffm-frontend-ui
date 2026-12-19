import { useEffect, useState } from 'react'
import { Hydrograph, type Line } from '../components/Hydrograph'
import { loadSampleRuns, type Run, type SampleRuns } from '../data/sampleRuns'

const RUN_COLORS: Record<string, string> = { distributed: '#0b6e99', semi: '#d9822b' }
const COMPONENTS = [
  { key: 'qs', label: 'surface runoff', color: '#2a9d8f' },
  { key: 'qi', label: 'interflow', color: '#8e6bbf' },
  { key: 'qg', label: 'groundwater', color: '#6c757d' },
] as const

export function Explorer() {
  const [data, setData] = useState<SampleRuns | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [shown, setShown] = useState<Record<string, boolean>>({ distributed: true, semi: true })
  const [components, setComponents] = useState<string>('')

  useEffect(() => {
    const ctl = new AbortController()
    loadSampleRuns(ctl.signal)
      .then(setData)
      .catch((e: unknown) => {
        if (!ctl.signal.aborted) setError(e instanceof Error ? e.message : String(e))
      })
    return () => ctl.abort()
  }, [])

  if (error) {
    return (
      <section className="page narrow">
        <h1>Results explorer</h1>
        <p role="alert" className="error">
          {error}
        </p>
      </section>
    )
  }
  if (!data) {
    return (
      <section className="page narrow">
        <h1>Results explorer</h1>
        <p aria-busy="true">Loading results…</p>
      </section>
    )
  }

  const lines: Line[] = data.runs
    .filter((r) => shown[r.id])
    .map((r) => ({
      id: r.id,
      label: r.label,
      values: r.series.q,
      color: RUN_COLORS[r.id] ?? '#333',
    }))
  // Components of a hidden run stay hidden; the choice is kept for when it is shown again.
  const split = data.runs.find((r) => r.id === components && shown[r.id])
  if (split) {
    for (const c of COMPONENTS) {
      lines.push({
        id: `${split.id}-${c.key}`,
        label: `${split.label}: ${c.label}`,
        values: split.series[c.key],
        color: c.color,
        dashed: true,
      })
    }
  }
  const semi = data.runs.find((r) => r.vs_distributed)

  return (
    <section className="page">
      <p className="eyebrow">Results explorer</p>
      <h1>{data.basin.name}</h1>
      <p className="lead">{data.basin.description}</p>
      <dl className="facts">
        <div>
          <dt>Area</dt>
          <dd>{data.basin.area_km2} km²</dd>
        </div>
        <div>
          <dt>Grid cells</dt>
          <dd>{data.basin.cells}</dd>
        </div>
        <div>
          <dt>Subbasins</dt>
          <dd>{data.basin.subbasins}</dd>
        </div>
        <div>
          <dt>Period</dt>
          <dd>
            {data.time[0]} to {data.time[data.time.length - 1]}, daily
          </dd>
        </div>
      </dl>

      <div className="controls" role="group" aria-label="Chart options">
        <fieldset>
          <legend>Runs</legend>
          {data.runs.map((r) => (
            <label key={r.id}>
              <input
                type="checkbox"
                checked={!!shown[r.id]}
                onChange={(e) => setShown({ ...shown, [r.id]: e.target.checked })}
              />
              <span className="swatch" style={{ background: RUN_COLORS[r.id] }} /> {r.label}
            </label>
          ))}
        </fieldset>
        <label className="select">
          Split into flow components
          <select value={components} onChange={(e) => setComponents(e.target.value)}>
            <option value="">No split</option>
            {data.runs.map((r) => (
              <option key={r.id} value={r.id}>
                {r.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <Hydrograph
        time={data.time}
        rain={data.rain_mm}
        lines={lines}
        title={`Daily rainfall and simulated discharge at the outlet of the ${data.basin.name.toLowerCase()}`}
      />

      {semi?.vs_distributed && (
        <p className="note">
          The semi-distributed run follows the fully distributed one closely: Nash–Sutcliffe
          efficiency {semi.vs_distributed.nse.toFixed(2)} against it, and{' '}
          {Math.abs(semi.vs_distributed.volume_pct).toFixed(1)} %{' '}
          {semi.vs_distributed.volume_pct < 0 ? 'less' : 'more'} water over the year.
        </p>
      )}

      <h2>Water balance over the period</h2>
      <BalanceTable runs={data.runs} />
    </section>
  )
}

const BALANCE_ROWS: { key: keyof Run['balance_mm']; label: string }[] = [
  { key: 'rain', label: 'Rainfall' },
  { key: 'evapotranspiration', label: 'Evapotranspiration' },
  { key: 'surface_runoff', label: 'Surface runoff' },
  { key: 'interflow', label: 'Interflow' },
  { key: 'groundwater_flow', label: 'Groundwater flow' },
]

export function BalanceTable({ runs }: { runs: Run[] }) {
  return (
    <div className="table-wrap">
      <table>
        <caption className="sr-only">Water balance in mm over the catchment</caption>
        <thead>
          <tr>
            <th scope="col">mm</th>
            {runs.map((r) => (
              <th key={r.id} scope="col" className="num">
                {r.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BALANCE_ROWS.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              {runs.map((r) => (
                <td key={r.id} className="num">
                  {r.balance_mm[row.key].toFixed(1)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
