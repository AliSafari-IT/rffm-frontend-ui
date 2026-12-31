import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../data/api'
import { openFloodMap, type FloodInflow, type LoadedFloodMap } from '../data/floodMap'
import { FloodView } from './FloodView'
import { Hydrograph, type Line } from './Hydrograph'

const COLORS = ['#0b6e99', '#d9822b', '#2a9d8f', '#8e6bbf', '#6c757d']
/** What the runner writes when the run itself gives the flow. */
const GIVEN = 'given values'
const HOUR_MS = 60 * 60 * 1000

/** The clock of the model as text. It names no time zone, so none may be added. */
const moment = (time: string) => time.replace('T', ' ').slice(0, 16)

/** The flood map of a run, with the river flow that caused it. */
export function FloodRun({ id }: { id: string }) {
  const [flood, setFlood] = useState<LoadedFloodMap>()
  const [error, setError] = useState<string>()

  useEffect(() => {
    let left = false
    api
      .runResults(id)
      .then(openFloodMap)
      .then((loaded) => {
        if (!left) setFlood(loaded)
      })
      .catch((e: unknown) => {
        if (!left) setError(e instanceof Error ? e.message : String(e))
      })
    return () => {
      left = true
    }
  }, [id])

  const data = flood?.data
  return (
    <section className="page">
      <p className="eyebrow">Flood map</p>
      <h1>{data?.title ?? 'Flood map'}</h1>
      <p>
        <Link to={`/runs/${encodeURIComponent(id)}`}>Back to the run</Link>
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!flood && !error && <p role="status">Loading the flood map…</p>}
      {flood && data && (
        <>
          <p className="lead">
            The deepest water at each place
            {data.start && data.end && `, from ${moment(data.start)} to ${moment(data.end)}`},
            simulated with {data.model}.
          </p>
          <p className="note">
            <strong>This is not a flood forecast.</strong>{' '}
            {data.inflow?.model.startsWith('WetSpa') &&
              'The river flow comes from WetSpa, whose flood peaks are often much too low. The real flood can be larger than this map shows. '}
            Do not use it to judge the risk at a place.
          </p>
          {data.summary && (
            <dl className="facts">
              <div>
                <dt>Flooded area, with the river</dt>
                <dd>{data.summary.flooded_area_km2.toFixed(2)} km²</dd>
              </div>
              <div>
                <dt>Deepest water</dt>
                <dd>{data.summary.max_depth_m.toFixed(1)} m</dd>
              </div>
              {data.inflow?.points.map(({ name, q_m3s }) => (
                <div key={name}>
                  <dt>Highest flow at {name}</dt>
                  <dd>{Math.round(q_m3s.reduce((a, b) => Math.max(a, b), 0))} m³/s</dd>
                </div>
              ))}
            </dl>
          )}
          <FloodView
            flood={flood}
            note={`Click or tap on the map to read the depth there. It is the mean depth in a cell of the model, and water of less than ${data.depth.lowest_m} m is left out. Where the water ends in a straight line, the area of the model ends too.`}
          />
          {data.inflow && <InflowChart inflow={data.inflow} />}
        </>
      )}
    </section>
  )
}

function InflowChart({ inflow }: { inflow: FloodInflow }) {
  const { time, lines } = useMemo(() => {
    const first = Date.parse(`${inflow.start}Z`)
    const steps = inflow.points[0]?.q_m3s.length ?? 0
    // Named by its end, as in the results of WetSpa
    const time = Array.from({ length: steps }, (_, i) =>
      new Date(first + (i + 1) * inflow.dt_hours * HOUR_MS).toISOString().slice(0, 16),
    )
    const lines: Line[] = inflow.points.map(({ name, q_m3s }, i) => ({
      id: name,
      label: name,
      values: q_m3s,
      color: COLORS[i % COLORS.length]!,
    }))
    return { time, lines }
  }, [inflow])
  if (time.length < 2) return null
  return (
    <>
      <h2>River flow into the flood model</h2>
      <p>
        {inflow.model === GIVEN
          ? 'The flow that was given for this run. It was not calculated by a model here.'
          : `Calculated by ${inflow.model}: ${inflow.title}.`}
      </p>
      <Hydrograph
        time={time}
        lines={lines}
        title="River flow into the flood model"
        stepName={inflow.dt_hours === 1 ? 'Hour' : 'Step'}
      />
    </>
  )
}
