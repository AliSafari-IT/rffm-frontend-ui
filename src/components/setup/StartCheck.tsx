import { useState } from 'react'
import { api, folderOf, isActive, type SettingsFile } from '../../data/api'
import { useAction } from '../../data/useAction'
import type { Basin } from '../../data/useBasins'

interface Props {
  file: SettingsFile
  /** What the last check found, if there was one. */
  basin?: Basin
  onStarted: () => void
}

/** Checks the input data of a basin from the list, after the choice of its tables. */
export function StartCheck({ file, basin, onStarted }: Props) {
  // undefined: nothing was chosen here, so the tables of the last check count.
  const [choice, setChoice] = useState<string | null>()
  const { busy, error, run } = useAction()
  const checking = basin && isActive(basin.latest)
  const loading = basin?.done && basin.suffix === undefined && !basin.problem
  if (checking || loading) return null

  const suffix = choice === undefined ? (basin?.suffix ?? null) : choice
  const endings = [...new Set([...file.second_tables, ...(basin?.suffix ? [basin.suffix] : [])])]
  const current =
    basin?.latest.status === 'succeeded' && !basin.problem && suffix === (basin.suffix ?? null)
  const start = () =>
    void run(async () => {
      await api.startCheck(file.path, { validation_suffix: suffix })
      onStarted()
    })
  const tables = [
    { ending: null, name: 'Only the first set', about: 'The tables that the settings file names.' },
    ...endings.map((ending) => ({
      ending,
      name: endings.length > 1 ? `Also the set ${ending}` : 'Both sets',
      about: `Also the files that end in ${ending}, such as P${ending}.txt. They can hold the years for the validation.`,
    })),
  ]
  return (
    <div className="start-check">
      {endings.length > 0 && (
        <fieldset className="options">
          <legend>Which tables of {file.title ?? folderOf(file.path)}?</legend>
          <div className="option-grid">
            {tables.map(({ ending, name, about }) => (
              <label key={name} className="option">
                <input
                  type="radio"
                  name="tables"
                  checked={suffix === ending}
                  onChange={() => setChoice(ending)}
                />
                <span>
                  <strong>{name}</strong>
                  <span>{about}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {!current && (
        <>
          {basin?.latest.status === 'succeeded' && basin.data && (
            <p className="open">The last check used other tables. Check again to use these.</p>
          )}
          <button type="button" className="button primary" onClick={start} disabled={busy}>
            Check the input data
          </button>
          <p className="muted">
            The check only reads the files. It runs no model and changes nothing.
          </p>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  )
}
