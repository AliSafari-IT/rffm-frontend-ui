import { useEffect, useState, type FormEvent } from 'react'
import { api, type BoundaryFile } from '../../data/api'
import { ROLES, tidied, type NewObservation, type Role, type Tidied } from '../../data/measured'
import { BASIN_OUTLET, pointTitle, type Experiment } from '../../data/studies'
import { useAction } from '../../data/useAction'
import { ActionError } from '../ActionError'
import { ConfirmButton } from '../ConfirmButton'

const fileName = (file: File) =>
  file.name
    .replace(/\.[^.]*$/, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 64) || 'measured_flow'

/** The measured flow that the baseline is compared with, and a form for more. */
export function MeasuredFlow(props: {
  experiment: Experiment
  projectId: string
  closed: boolean
  reload: () => void
}) {
  const { experiment, projectId, closed, reload } = props
  const { busy, error, run } = useAction()
  const observations = experiment.observations ?? []
  const title = (place: string) =>
    pointTitle(
      experiment.points.find(({ name }) => name === place) ?? { name: place, subbasin: null },
    )
  return (
    <>
      <p>
        With measured flow, a comparison also tells how well the baseline follows it: the whole
        flow, the floods, their time and their volume. A place without measured flow is marked as
        not validated.
      </p>
      {observations.length === 0 && <p className="muted">No measured flow yet.</p>}
      <ul className="rows">
        {observations.map((each) => (
          <li key={each.id}>
            <span>
              <strong>{each.title}</strong>
              <small>
                {title(each.place)} · {ROLES[each.role][0]} · {each.first_day} to {each.last_day} ·{' '}
                {each.source}
              </small>
              {each.independence && <small>Why it is independent: {each.independence}</small>}
              {each.role !== 'calibration' && !each.checked && (
                <small className="muted">
                  The role is what you say. There is no calibration here to check it against.
                </small>
              )}
            </span>
            {!closed && (
              <ConfirmButton
                label="Take out"
                name={`Take out ${each.title}`}
                question="Comparisons that used it stay. Take it out?"
                yes="Yes, take it out"
                no="Keep it"
                busy={busy}
                onConfirm={() =>
                  void run(async () => {
                    await api.removeObservation(experiment.id, each.id)
                    reload()
                  })
                }
              />
            )}
          </li>
        ))}
      </ul>
      <ActionError error={error} />
      {!closed && (
        <details className="upload">
          <summary>Add measured flow</summary>
          <NewMeasuredFlow {...{ experiment, projectId, reload }} />
        </details>
      )}
    </>
  )
}

function NewMeasuredFlow(props: { experiment: Experiment; projectId: string; reload: () => void }) {
  const { experiment, projectId, reload } = props
  const { busy, error, problems, run } = useAction()
  const [known, setKnown] = useState<BoundaryFile[]>([])
  const [fileId, setFileId] = useState('')
  const [file, setFile] = useState<File>()
  const [clean, setClean] = useState<Tidied>()
  const [title, setTitle] = useState('')
  const [place, setPlace] = useState(BASIN_OUTLET)
  const [role, setRole] = useState<Role>()
  const [source, setSource] = useState('')
  const [why, setWhy] = useState('')
  const [label, setLabel] = useState<'start' | 'end'>('start')
  const [first, setFirst] = useState('')
  const [last, setLast] = useState('')
  const [done, setDone] = useState('')

  useEffect(() => {
    let here = true
    api.boundaryFiles(projectId).then(
      (files) => here && setKnown(files.filter(({ kind }) => kind === 'discharge')),
      () => undefined, // then only a new file can be chosen
    )
    return () => {
      here = false
    }
  }, [projectId])

  const choose = (chosen: File | undefined) => {
    setFile(chosen)
    setClean(undefined)
    void chosen?.text().then((text) => setClean(tidied(text)))
  }
  const send = (event: FormEvent) => {
    event.preventDefault()
    if (!role) return
    setDone('')
    void run(async () => {
      let id = fileId
      if (!id) {
        if (!file || !clean) return
        const upload = new File([clean.text], file.name, { type: 'text/csv' })
        const about = { kind: 'discharge', name: fileName(file), unit: 'm3/s' } as const
        const saved = await api.uploadBoundaryFile(projectId, about, upload)
        // It stays when the role is refused, so that the next try does not send it again.
        setKnown((files) => [saved, ...files])
        setFileId(saved.id)
        id = saved.id
      }
      const body: NewObservation = {
        title,
        file_id: id,
        place,
        role,
        source,
        time_label: label,
        ...(role === 'independent' && { independence: why }),
        ...(first && { first_day: first }),
        ...(last && { last_day: last }),
      }
      const added = await api.addObservation(experiment.id, body)
      setDone(`${added.title} is added. The next comparison uses it.`)
      setTitle('')
      setRole(undefined)
      setWhy('')
      reload()
    })
  }
  return (
    <form className="start-form" onSubmit={send}>
      <label>
        File
        <select value={fileId} onChange={({ target }) => setFileId(target.value)}>
          <option value="">A new file</option>
          {known.map((each) => (
            <option key={each.id} value={each.id}>
              {each.name} ({each.first_time.slice(0, 10)} to {each.last_time.slice(0, 10)})
            </option>
          ))}
        </select>
      </label>
      {fileId === '' && (
        <>
          <p className="muted">
            A CSV file with the columns <code>time</code> and <code>value</code>, in m³/s and at
            regular times. Use the clock of the weather tables. Rows without a flow, or with one
            below zero, are left out, and nothing is filled in. The file is kept on this website.
          </p>
          <pre className="code">{`time,value
2021-07-14T00:00,12.5
2021-07-15T00:00,18`}</pre>
          <label>
            New file, at most 10 MB
            <input
              className="app-auth-input"
              type="file"
              accept=".csv,.txt"
              onChange={({ target }) => choose(target.files?.[0])}
              required
            />
            {clean && (
              <small className="muted" role="status">
                {clean.rows.toLocaleString('en')} rows with a flow
                {clean.missing > 0 &&
                  `, and ${clean.missing.toLocaleString('en')} without one that are left out`}
                .
              </small>
            )}
          </label>
        </>
      )}
      <label>
        Name of this flow
        <input
          className="app-auth-input"
          value={title}
          onChange={({ target }) => setTitle(target.value)}
          maxLength={120}
          placeholder="Gauge at the bridge, 2010 to 2015"
          required
        />
      </label>
      <label>
        Where was it measured?
        <select value={place} onChange={({ target }) => setPlace(target.value)}>
          <option value={BASIN_OUTLET}>Outlet of the basin</option>
          {experiment.points.map((point) => (
            <option key={point.name} value={point.name}>
              {pointTitle(point)}
            </option>
          ))}
        </select>
        <small className="muted">Only the places of this experiment have calculated flow.</small>
      </label>
      <label>
        Who measured it, and where does it come from?
        <input
          className="app-auth-input"
          value={source}
          onChange={({ target }) => setSource(target.value)}
          minLength={3}
          maxLength={500}
          placeholder="The water agency, station 12"
          required
        />
      </label>
      <fieldset className="options">
        <legend>What is its role?</legend>
        {(Object.keys(ROLES) as Role[]).map((each) => (
          <label key={each} className="option">
            <input
              type="radio"
              name="measured-role"
              checked={role === each}
              onChange={() => setRole(each)}
              required
            />
            <span>
              <strong>{ROLES[each][0]}</strong>
              <small>{ROLES[each][1]}</small>
            </span>
          </label>
        ))}
      </fieldset>
      {role === 'independent' && (
        <label>
          Why is it independent?
          <input
            className="app-auth-input"
            value={why}
            onChange={({ target }) => setWhy(target.value)}
            minLength={3}
            maxLength={500}
            placeholder="The calibration only used the gauge at the outlet"
            required
          />
          <small className="muted">This goes into the report in your words.</small>
        </label>
      )}
      <div className="fields">
        <label>
          First day to use (optional)
          <input
            className="app-auth-input"
            type="date"
            value={first}
            onChange={({ target }) => setFirst(target.value)}
          />
        </label>
        <label>
          Last day to use (optional)
          <input
            className="app-auth-input"
            type="date"
            value={last}
            onChange={({ target }) => setLast(target.value)}
          />
        </label>
        <label>
          A time in the file is
          <select value={label} onChange={({ target }) => setLabel(target.value as typeof label)}>
            <option value="start">the start of its step</option>
            <option value="end">the end of its step</option>
          </select>
        </label>
      </div>
      <div>
        <button className="button primary" disabled={busy || (fileId === '' && !clean)}>
          Add this flow
        </button>
      </div>
      <ActionError error={error} problems={problems} />
      <p role="status">{done}</p>
    </form>
  )
}
