import { useEffect, useState } from 'react'
import { FloodMap } from '../components/FloodMap'
import {
  DEPTH_CLASSES,
  loadFloodMap,
  type FloodGauge,
  type FloodLayer,
  type LoadedFloodMap,
} from '../data/floodMap'
import { signed } from '../data/scores'
import { Page } from './guide/parts'

const SAMPLE = '/data/sample-flood-map.json'

const LAYERS: { id: FloodLayer; label: string }[] = [
  { id: 'depth', label: 'Water depth' },
  { id: 'river', label: 'River at its usual flow' },
  { id: 'gauges', label: 'Gauges' },
  { id: 'background', label: 'Background map' },
]

export function MapPage() {
  const [flood, setFlood] = useState<LoadedFloodMap>()
  const [error, setError] = useState<string>()
  const [shown, setShown] = useState<Record<FloodLayer, boolean>>({
    depth: true,
    river: true,
    gauges: true,
    background: true,
  })

  useEffect(() => {
    const leaving = new AbortController()
    loadFloodMap(SAMPLE, leaving.signal)
      .then(setFlood)
      .catch((e: unknown) => {
        if (!leaving.signal.aborted) setError(e instanceof Error ? e.message : String(e))
      })
    return () => leaving.abort()
  }, [])

  return (
    <section className="page">
      <p className="eyebrow">Sample flood map</p>
      <h1>{flood?.data.title ?? 'Map'}</h1>
      <p className="lead">
        How deep the water stood at the highest point of the flood, simulated with a hydraulic model
        on 15 km of river between Arkansas and Oklahoma.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!flood && !error && <p role="status">Loading the flood map…</p>}
      {flood && (
        <>
          <div className="controls">
            <fieldset>
              <legend>Show on the map</legend>
              {LAYERS.map(({ id, label }) => (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={shown[id]}
                    onChange={(e) => setShown({ ...shown, [id]: e.target.checked })}
                  />
                  {label}
                </label>
              ))}
            </fieldset>
          </div>
          <FloodMap flood={flood} shown={shown} />
          <Legend />
          <p className="muted">
            Click or tap on the map to read the depth there, or on a gauge to see its water levels.
            In the river itself, the depth is counted from the usual water surface and not from the
            river bed.
          </p>

          <h2>How well the levels fit</h2>
          <LevelsTable gauges={flood.data.gauges} datum={flood.data.vertical_datum} />

          <h2>What to know about this sample</h2>
          <ul className="prose">
            <li>
              The model is {flood.data.model} of Deltares. The measured flow at Siloam Springs goes
              in. The other measured levels are only used to check the result.
            </li>
            <li>
              The roughness of the woods was chosen with this same flood, so a check with another
              flood is fairer. For the smaller flood of April 2025 the highest level at Watts was
              0.30 m too high.
            </li>
            <li>Where the water ends in a straight line, the area of the model ends too.</li>
            <li>Bridges, rain on the area and side streams are not in the model.</li>
            <li>It is a test of the method. Do not use it to judge the risk at a place.</li>
          </ul>
          <p>
            Maps of your own river are not possible on this page yet. See{' '}
            <Page to="limits">What RFFM cannot do yet</Page>.
          </p>
          <p className="muted">
            Data: ground and gauges from the U.S. Geological Survey, land cover from ESA WorldCover
            2021 (contains modified Copernicus Sentinel data, CC BY 4.0).
          </p>
        </>
      )}
    </section>
  )
}

function Legend() {
  return (
    <div className="flood-legend">
      <p id="flood-legend">Water depth</p>
      <ul aria-labelledby="flood-legend">
        {DEPTH_CLASSES.map(({ label, color }) => (
          <li key={label}>
            <span style={{ background: color }} /> {label}
          </li>
        ))}
      </ul>
    </div>
  )
}

function LevelsTable({ gauges, datum }: { gauges: FloodGauge[]; datum: string }) {
  return (
    <div className="table-wrap results">
      <table>
        <caption>Highest water level during the flood, m above {datum}</caption>
        <thead>
          <tr>
            <th scope="col">Gauge</th>
            <th scope="col" className="num">
              Measured
            </th>
            <th scope="col" className="num">
              Simulated
            </th>
            <th scope="col" className="num">
              Difference
            </th>
          </tr>
        </thead>
        <tbody>
          {gauges.map(({ name, peak_measured_m: measured, peak_simulated_m: simulated }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td className="num">{measured?.toFixed(2) ?? '–'}</td>
              <td className="num">{simulated?.toFixed(2) ?? '–'}</td>
              <td className="num">
                {measured !== null && simulated !== null ? signed(simulated - measured, 2) : '–'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
