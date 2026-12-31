import { useState, type FormEvent } from 'react'
import { api, boundaryFileUrl, type BoundaryFile, type NewBoundaryFile } from '../data/api'
import { KINDS, minute, sizeText } from '../data/scenarios'
import { useAction } from '../data/useAction'
import { ActionError } from './ActionError'
import { ConfirmButton } from './ConfirmButton'

const MAX_BYTES = 10 * 1024 * 1024
/** The API takes only these letters in the name of a file. */
const nameFrom = (file: File) =>
  file.name
    .replace(/\.[^.]*$/, '')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .slice(0, 64)
const moment = (time: string) => minute(time).replace('T', ' ')

/** The uploaded files of a project, with a form for another one. */
export function BoundaryFiles(props: {
  projectId: string
  files: BoundaryFile[]
  /** No new files in an archived project. */
  closed: boolean
  reload: () => void
}) {
  const { projectId, files, closed, reload } = props
  const { busy, error, run } = useAction()
  return (
    <section aria-labelledby="files">
      <h3 id="files">Boundary files</h3>
      <p>
        River flow or water levels at the edge of a flood model. An uploaded file is kept on this
        website, and every scenario of this project can use it. You can also keep such a file on
        your computer and only name its path in the scenario.
      </p>
      <ActionError error={error} />
      {files.length === 0 && <p className="muted">No files yet.</p>}
      <ul className="rows">
        {files.map((file) => (
          <li key={file.id}>
            <span>
              <strong>{file.name}</strong>
              <small>
                {[
                  KINDS[file.kind],
                  `${moment(file.first_time)} to ${moment(file.last_time)}`,
                  `${file.rows} ${file.kind === 'inflow_file' ? 'steps' : 'values'} in ${file.unit === 'm3/s' ? 'm³/s' : `m, ${file.vertical_datum}`}`,
                  file.crs,
                  sizeText(file.size),
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </span>
            <span className="row-actions">
              <a
                className="button small"
                href={boundaryFileUrl(file.id)}
                aria-label={`Download ${file.name}`}
                download
              >
                Download
              </a>
              <ConfirmButton
                label="Delete"
                name={`Delete ${file.name}`}
                question="Delete this file?"
                yes="Yes, delete"
                no="Keep it"
                busy={busy}
                onConfirm={() =>
                  void run(async () => {
                    await api.deleteBoundaryFile(file.id)
                    reload()
                  })
                }
              />
            </span>
          </li>
        ))}
      </ul>
      {!closed && <Upload projectId={projectId} reload={reload} />}
    </section>
  )
}

function Upload({ projectId, reload }: { projectId: string; reload: () => void }) {
  const { busy, error, problems, run } = useAction()
  const [kind, setKind] = useState<BoundaryFile['kind']>('discharge')
  const [name, setName] = useState('')
  const [datum, setDatum] = useState('')
  const [file, setFile] = useState<File>()
  const [done, setDone] = useState('')
  const tooLarge = file !== undefined && file.size > MAX_BYTES

  const send = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const form = event.currentTarget
    if (!file || tooLarge) return
    setDone('')
    const about: NewBoundaryFile =
      kind === 'discharge'
        ? { kind, name, unit: 'm3/s' }
        : kind === 'water_level'
          ? { kind, name, unit: 'm', vertical_datum: datum }
          : { kind, name }
    void run(async () => {
      const saved = await api.uploadBoundaryFile(projectId, about, file)
      setDone(`${saved.name} is uploaded, with ${saved.rows} values.`)
      setName('')
      setFile(undefined)
      form.reset()
      reload()
    })
  }
  return (
    <details className="upload">
      <summary>Upload a file</summary>
      <form className="start-form" onSubmit={send}>
        <label>
          What is in the file?
          <select
            value={kind}
            onChange={(event) => setKind(event.target.value as BoundaryFile['kind'])}
          >
            {Object.entries(KINDS).map(([id, label]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        {kind === 'inflow_file' ? (
          <p className="muted">
            The file <code>inflow.json</code> that a WetSpa run wrote for a flood model.
          </p>
        ) : (
          <>
            <p className="muted">
              A CSV file with the columns <code>time</code> and <code>value</code>, in{' '}
              {kind === 'discharge' ? 'm³/s' : 'metres'}. Write a point in the numbers, and the
              times without a time zone.
            </p>
            <pre className="code">{`time,value
2021-07-14T00:00,${kind === 'discharge' ? '12.5' : '0.42'}
2021-07-14T01:00,${kind === 'discharge' ? '18' : '0.57'}`}</pre>
          </>
        )}
        <label>
          File, at most 10 MB
          <input
            className="app-auth-input"
            type="file"
            accept={kind === 'inflow_file' ? '.json' : '.csv,.txt'}
            onChange={(event) => {
              const chosen = event.target.files?.[0]
              setFile(chosen)
              if (chosen && !name) setName(nameFrom(chosen))
            }}
            required
          />
        </label>
        <label>
          Name: letters, digits and _
          <input
            className="app-auth-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={64}
            pattern="[A-Za-z0-9_]+"
            title="Only letters, digits and _"
            autoCapitalize="none"
            spellCheck={false}
            required
          />
        </label>
        {kind === 'water_level' && (
          <label>
            Vertical datum: where 0 m is. It must be that of the flood model.
            <input
              className="app-auth-input"
              value={datum}
              onChange={(event) => setDatum(event.target.value)}
              maxLength={40}
              pattern=".*\S.*"
              title="Such as NAVD88 or TAW"
              placeholder="NAVD88"
              required
            />
          </label>
        )}
        {tooLarge && (
          <p role="alert" className="error">
            This file is larger than 10 MB.
          </p>
        )}
        <div>
          <button className="button primary" disabled={busy || tooLarge}>
            {busy ? 'Uploading…' : 'Upload the file'}
          </button>
        </div>
        <ActionError error={error} problems={problems} />
        <p role="status">{done}</p>
      </form>
    </details>
  )
}
