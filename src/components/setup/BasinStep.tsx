import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, folderOf, isActive, type Computer } from '../../data/api'
import { basinLists, pathProblem, SETTINGS_PATTERN } from '../../data/basinList'
import { stepName } from '../../data/inspection'
import { MODELS, openFindings, withBasin, type Change, type Setup } from '../../data/setup'
import { useAction } from '../../data/useAction'
import { isConnected, type Basin } from '../../data/useBasins'
import { useNow } from '../../data/useNow'
import { NoList, NotInList, PathNote, SettingsCards } from '../SettingsCards'
import { UpdateNotice } from '../UpdateNotice'
import { StartCheck } from './StartCheck'

interface Props {
  setup: Setup
  change: Change
  basins: Basin[]
  /** undefined: not known yet. */
  computers: Computer[] | undefined
  /** There is no contact with the server now. */
  lost: boolean
  reload: () => void
  /** A settings file to add, from a link to this page. */
  newPath?: string
}

export function BasinStep(props: Props) {
  const { setup, change, basins, computers, lost, reload, newPath = '' } = props
  const lists = basinLists(computers)
  const listed = lists.flatMap((list) => list.files)
  const checked = new Map(basins.map((basin) => [basin.path, basin]))
  const others = basins.filter((basin) => !listed.some((file) => file.path === basin.path))
  const chosen = listed.find((file) => file.path === setup.path && !file.problem)
  const choose = (path: string) => change((before) => withBasin(before, path))
  const facts = (path: string) => {
    const basin = checked.get(path)
    return basin && <BasinFacts setup={setup} basin={basin} />
  }
  const add = (
    <AddBasin
      first={newPath}
      computers={computers}
      onAdded={(path) => {
        choose(path)
        reload()
      }}
    />
  )
  return (
    <>
      <Connection computers={lost ? undefined : computers} />
      <fieldset className="options">
        <legend>Which basin?</legend>
        {lists.length > 0 && (
          <SettingsCards
            lists={lists}
            // A scenario or a calibration is here only when it was chosen or checked before.
            pick={(files) =>
              files.filter(
                ({ kind, path }) => kind === 'basin' || path === setup.path || checked.has(path),
              )
            }
            group="basin"
            chosen={setup.path}
            onChoose={choose}
            facts={(file) =>
              facts(file.path) ??
              (file.second_tables.length > 0 && (
                <span>Has a second set of tables, {file.second_tables.join(', ')}</span>
              ))
            }
          />
        )}
        {lists.length > 0 && others.length > 0 && (
          <p className="muted">Checked before, and not in the list:</p>
        )}
        {lists.length === 0 && basins.length === 0 && (
          <p className="muted">No basin was checked yet. Add the first one below.</p>
        )}
        <div className="option-grid">
          {others.map(({ path }) => (
            <label key={path} className="option">
              <input
                type="radio"
                name="basin"
                checked={setup.path === path}
                onChange={() => choose(path)}
              />
              <span>
                <strong>{folderOf(path)}</strong>
                {lists.length > 0 && <span>{path}</span>}
                {facts(path)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {chosen && (
        <StartCheck
          key={chosen.path}
          file={chosen}
          basin={checked.get(chosen.path)}
          onStarted={reload}
        />
      )}
      {lists.length > 0 ? (
        <NotInList key={newPath} open={newPath !== ''}>
          {add}
        </NotInList>
      ) : (
        <>
          <h3>Add another basin</h3>
          <NoList names={(computers ?? []).map((computer) => computer.name)} />
          {add}
        </>
      )}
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

function Connection({ computers }: { computers: Computer[] | undefined }) {
  const now = useNow(true)
  if (!computers) return <p role="status">Looking for your computer…</p>
  const [last] = computers
  if (!last) {
    return (
      <p role="status" className="note">
        Models run on your own computer. <Link to="/account/computer">Set up a computer</Link>{' '}
        first.
      </p>
    )
  }
  if (!isConnected(last, now)) {
    return (
      <p role="status" className="note">
        <strong>Your computer is not connected.</strong> Switch it on and start the runner. You can
        already choose here, and a check starts as soon as the computer is back.
      </p>
    )
  }
  return (
    <>
      <p role="status">
        <strong className="done">{last.name} is connected.</strong> The model runs there, and your
        files stay there.
      </p>
      <UpdateNotice computer={last} />
    </>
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

function AddBasin(props: {
  first: string
  computers: Computer[] | undefined
  onAdded: (path: string) => void
}) {
  const { first, computers, onAdded } = props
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
      <div className="fields">
        <label>
          Its settings file, in the runner's folder
          <input
            className="app-auth-input"
            value={path}
            onChange={(event) => setPath(event.target.value)}
            maxLength={500}
            pattern={SETTINGS_PATTERN}
            title="The path of a .json file"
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
      <PathNote path={path} computers={computers} />
      <div>
        <button className="button" disabled={busy}>
          {pathProblem(path, computers) ? 'Add anyway' : 'Add and check the input data'}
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
