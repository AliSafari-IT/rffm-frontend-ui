import { useState, type ReactNode } from 'react'
import {
  DEPTH_CLASSES,
  type FloodGauge,
  type FloodLayer,
  type LoadedFloodMap,
} from '../data/floodMap'
import { signed } from '../data/scores'
import { FloodMap } from './FloodMap'

const LAYERS: { id: FloodLayer; label: string }[] = [
  { id: 'depth', label: 'Water depth' },
  { id: 'river', label: 'River at its usual flow' },
  { id: 'gauges', label: 'Gauges' },
  { id: 'background', label: 'Background map' },
]

/** A flood on the map with its switches and colours, and the levels at the gauges below it. */
export function FloodView({ flood, note }: { flood: LoadedFloodMap; note: ReactNode }) {
  const { gauges, river, vertical_datum: datum } = flood.data
  const [shown, setShown] = useState<Record<FloodLayer, boolean>>({
    depth: true,
    river: true,
    gauges: true,
    background: true,
  })
  const there = LAYERS.filter(
    ({ id }) =>
      (id !== 'river' || river.coordinates.length > 0) && (id !== 'gauges' || gauges.length > 0),
  )
  return (
    <>
      <div className="controls">
        <fieldset>
          <legend>Show on the map</legend>
          {there.map(({ id, label }) => (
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
      <p className="muted">{note}</p>
      {gauges.length > 0 && (
        <>
          <h2>
            {gauges.some((gauge) => gauge.peak_measured_m !== null)
              ? 'How well the levels fit'
              : 'Water levels at the gauges'}
          </h2>
          <LevelsTable gauges={gauges} datum={datum} />
        </>
      )}
    </>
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
  const measured = gauges.some((gauge) => gauge.peak_measured_m !== null)
  return (
    <div className="table-wrap results">
      <table>
        <caption>Highest water level during the flood, m above {datum}</caption>
        <thead>
          <tr>
            <th scope="col">Gauge</th>
            {measured && (
              <th scope="col" className="num">
                Measured
              </th>
            )}
            <th scope="col" className="num">
              Simulated
            </th>
            {measured && (
              <th scope="col" className="num">
                Difference
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {gauges.map(({ name, peak_measured_m: real, peak_simulated_m: simulated }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {measured && <td className="num">{real?.toFixed(2) ?? '–'}</td>}
              <td className="num">{simulated?.toFixed(2) ?? '–'}</td>
              {measured && (
                <td className="num">
                  {real !== null && simulated !== null ? signed(simulated - real, 2) : '–'}
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
