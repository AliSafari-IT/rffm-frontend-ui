import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Computer, FloodModel, InflowFile } from '../data/api'
import { fittingInflows, startFloodRun } from '../data/models'
import { useAction } from '../data/useAction'

/** For an input of the type datetime-local. */
const minute = (time: string) => time.slice(0, 16)
const moment = (time: string) => minute(time).replace('T', ' ')

/** Starts a run of SFINCS: which flood model, with the river flow of which run, and which days. */
export function FloodStart({ computers }: { computers: Computer[] | undefined }) {
  // Both files must be on one computer, so each flood model keeps the flow that lies beside it.
  const found = (computers ?? []).flatMap((computer) =>
    (computer.basins?.flood_models ?? []).map((flood) => ({
      computer,
      flood,
      key: `${computer.id} ${flood.path}`,
      inflows: fittingInflows(flood, computer.basins?.inflows ?? []),
    })),
  )
  const [picked, setPicked] = useState<string>()
  const usable = found.filter(({ flood }) => !flood.problem)
  const chosen =
    usable.find(({ key }) => key === picked) ?? (usable.length === 1 ? usable[0] : undefined)

  if (found.length === 0) {
    return (
      <p className="note">
        <strong>No flood model was found on your computer.</strong> A flood model is a folder with
        the file <code>sfincs.inp</code>, in the folder of the runner. The guide tells how to{' '}
        <Link to="/guide/flood-map">make a flood map</Link>.
      </p>
    )
  }
  return (
    <>
      <fieldset className="options">
        <legend>Which flood model?</legend>
        <div className="option-grid">
          {found.map(({ computer, flood, key }) => (
            <label key={key} className={flood.problem ? 'option off' : 'option'}>
              <input
                type="radio"
                name="flood"
                checked={chosen?.key === key}
                disabled={flood.problem !== null}
                onChange={() => setPicked(key)}
              />
              <span>
                <strong>{flood.title ?? flood.path}</strong>
                <span>
                  {flood.path} on {computer.name}
                </span>
                {flood.problem && <span className="error">Cannot be used: {flood.problem}</span>}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {chosen && <FlowForm key={chosen.key} flood={chosen.flood} inflows={chosen.inflows} />}
    </>
  )
}

function FlowForm({ flood, inflows }: { flood: FloodModel; inflows: InflowFile[] }) {
  const navigate = useNavigate()
  const { busy, error, run } = useAction()
  const [path, setPath] = useState<string>()
  const [title, setTitle] = useState(flood.title ?? flood.path)
  const [start, setStart] = useState(minute(flood.start ?? ''))
  const [end, setEnd] = useState(minute(flood.end ?? ''))
  const inflow = inflows.find((file) => file.path === path) ?? inflows[0]

  if (!inflow) {
    return (
      <p className="note">
        <strong>There is no river flow for this flood model yet.</strong> Choose WetSpa above, and
        then this flood model under “Also save the river flow for a flood model”.
        {flood.gauges.length > 0 && ` It takes the flow at ${flood.gauges.join(', ')}.`} The new
        flow appears here about a minute after that run.
      </p>
    )
  }
  const begin = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const started = await startFloodRun(flood, inflow, title, { start, end })
      await navigate(`/runs/${started.id}`)
    })
  }
  return (
    <form className="start-form" onSubmit={begin}>
      <fieldset className="options">
        <legend>Which river flow?</legend>
        <div className="option-grid">
          {inflows.map((file) => (
            <label key={file.path} className="option">
              <input
                type="radio"
                name="inflow"
                checked={inflow.path === file.path}
                onChange={() => setPath(file.path)}
              />
              <span>
                <strong>{file.title ?? file.path}</strong>
                <span>{file.path}</span>
                <span className="muted">
                  {moment(file.start)} to {moment(file.end)}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Name of the run
        <input
          className="app-auth-input"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={120}
          pattern=".*\S.*"
          title="Some text"
          required
        />
      </label>
      <label>
        Start of the flood
        <input
          className="app-auth-input"
          type="datetime-local"
          value={start}
          min={minute(inflow.start)}
          max={minute(inflow.end)}
          onChange={(event) => setStart(event.target.value)}
          required
        />
      </label>
      <label>
        End of the flood
        <input
          className="app-auth-input"
          type="datetime-local"
          value={end}
          min={start || minute(inflow.start)}
          max={minute(inflow.end)}
          onChange={(event) => setEnd(event.target.value)}
          required
        />
      </label>
      <p className="muted">
        Start about a day before the highest flow, so that the river can fill up first. Longer
        periods take longer to calculate. The times follow the clock of your rainfall table.
      </p>
      <div>
        <button className="button primary" disabled={busy}>
          Make the flood map
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </form>
  )
}
