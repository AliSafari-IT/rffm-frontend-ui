import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, folderOf, isActive } from '../../data/api'
import { stepName } from '../../data/inspection'
import { MODELS, openFindings, withBasin, type Change, type Setup } from '../../data/setup'
import { useAction } from '../../data/useAction'
import { useConnection, type Basin } from '../../data/useBasins'

interface Props {
  setup: Setup
  change: Change
  basins: Basin[]
  reload: () => void
  /** A settings file to add, from a link to this page. */
  newPath?: string
}

export function BasinStep({ setup, change, basins, reload, newPath = '' }: Props) {
  return (
    <>
      <Connection />
      <fieldset className="options">
        <legend>Which basin?</legend>
        {basins.length === 0 && (
          <p className="muted">No basin was checked yet. Add the first one below.</p>
        )}
        <div className="option-grid">
          {basins.map((basin) => (
            <label key={basin.path} className="option">
              <input
                type="radio"
                name="basin"
                checked={setup.path === basin.path}
                onChange={() => change((before) => withBasin(before, basin.path))}
              />
              <span>
                <strong>{folderOf(basin.path)}</strong>
                <BasinFacts setup={setup} basin={basin} />
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <AddBasin
        first={newPath}
        onAdded={(path) => {
          change((before) => withBasin(before, path))
          reload()
        }}
      />
      <fieldset className="options">
        <legend>Which model?</legend>
        <div className="option-grid">
          {MODELS.map((model) => (
            <label key={model.name} className="option">
              <input
                type="radio"
                name="model"
                checked={setup.distributed === model.distributed}
                onChange={() => change((before) => ({ ...before, distributed: model.distributed }))}
              />
              <span>
                <strong>{model.name}</strong>
                <span>{model.about}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <p className="muted">
        A search with the fully distributed model itself comes in a later version.
      </p>
    </>
  )
}

function Connection() {
  const computer = useConnection()
  if (computer === undefined) return <p role="status">Looking for your computer…</p>
  if (computer === null) {
    return (
      <p role="status" className="note">
        Models run on your own computer. <Link to="/account">Link a computer</Link> first.
      </p>
    )
  }
  if (computer === 'away') {
    return (
      <p role="status" className="note">
        <strong>Your computer is not connected.</strong> Switch it on and start the runner. You can
        already choose here, and a check starts as soon as the computer is back.
      </p>
    )
  }
  return (
    <p role="status">
      <strong className="done">{computer.name} is connected.</strong> The model runs there, and your
      files stay there.
    </p>
  )
}

function BasinFacts({ setup, basin }: { setup: Setup; basin: Basin }) {
  const { latest, data, problem } = basin
  if (isActive(latest)) return <span>The input data are being checked.</span>
  if (latest.status !== 'succeeded' || problem) {
    return <span className="error">The check did not work. See the next step.</span>
  }
  if (!data) return <span>Loading…</span>
  const { errors, warnings } = openFindings(setup, data)
  const facts = [
    data.start && data.end && `${data.start} to ${data.end}`,
    `time step ${stepName(data.stepHours)}`,
    data.rainStations > 0 &&
      `${data.rainStations} rain ${data.rainStations === 1 ? 'station' : 'stations'}`,
    data.areaKm2 !== null && `${data.areaKm2.toLocaleString('en')} km²`,
    `snow ${data.snow ? 'on' : 'off'}`,
  ].filter(Boolean)
  return (
    <>
      <span>{facts.join(', ')}</span>
      {errors > 0 ? (
        <span className="error">
          {errors === 1 ? '1 problem' : `${errors} problems`} in the input data
        </span>
      ) : warnings > 0 ? (
        <span className="open">
          {warnings === 1 ? '1 thing' : `${warnings} things`} to look at in the input data
        </span>
      ) : (
        <span className="done">Input data checked</span>
      )}
    </>
  )
}

function AddBasin({ first, onAdded }: { first: string; onAdded: (path: string) => void }) {
  const [path, setPath] = useState(first)
  const [suffix, setSuffix] = useState('')
  const { busy, error, run } = useAction()
  const add = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const file = path.trim()
      await api.startCheck(file, { validation_suffix: suffix || null })
      setPath('')
      setSuffix('')
      onAdded(file)
    })
  }
  const plain = { autoCapitalize: 'none', autoCorrect: 'off', spellCheck: false }
  return (
    <form className="start-form add-basin" onSubmit={add}>
      <h3>Add another basin</h3>
      <div className="fields">
        <label>
          Its settings file, in the runner's folder
          <input
            className="app-auth-input"
            value={path}
            onChange={(event) => setPath(event.target.value)}
            maxLength={500}
            placeholder="basin/config.json"
            required
            {...plain}
          />
        </label>
        <label>
          Ending of a second set of tables, if any
          <input
            className="app-auth-input"
            value={suffix}
            onChange={(event) => setSuffix(event.target.value.trim())}
            maxLength={20}
            pattern="[A-Za-z0-9_\-]+"
            title="Letters, digits, _ and -"
            placeholder="_2 for P_2.txt and Q_2.txt"
            {...plain}
          />
        </label>
      </div>
      <div>
        <button className="button" disabled={busy}>
          Add and check the input data
        </button>
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <p className="muted">The check only reads the files. It runs no model and changes nothing.</p>
    </form>
  )
}
