import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { FloodRun } from '../components/FloodRun'
import { FloodView } from '../components/FloodView'
import { loadFloodMap, type LoadedFloodMap } from '../data/floodMap'
import { Page } from './guide/parts'

const SAMPLE = '/data/sample-flood-map.json'

/** /map shows the sample, and /map?run=<id> the results of a run from the Runs page. */
export function MapPage() {
  const [search] = useSearchParams()
  const run = search.get('run')
  return run ? <FloodRun key={run} id={run} /> : <Sample />
}

function Sample() {
  const [flood, setFlood] = useState<LoadedFloodMap>()
  const [error, setError] = useState<string>()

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
          <FloodView
            flood={flood}
            note="Click or tap on the map to read the depth there, or on a gauge to see its water levels. In the river itself, the depth is counted from the usual water surface and not from the river bed."
          />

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
            To make a map of your own river, see <Page to="flood-map">Make a flood map</Page>.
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
