import type { ReactNode } from 'react'
import { Link } from 'react-router'
import type { Computer, SettingsFile } from '../data/api'
import { nameOf, pathProblem, type BasinList } from '../data/basinList'
import { agoText } from '../data/dates'
import { useNow } from '../data/useNow'

interface Props {
  lists: BasinList[]
  /** The settings files to show of one computer, in their order. */
  pick: (files: SettingsFile[]) => SettingsFile[]
  /** The name of the group of radio buttons. */
  group: string
  chosen: string | null
  onChoose: (path: string) => void
  facts?: (file: SettingsFile) => ReactNode
}

/** The settings files on each computer, to choose one. */
export function SettingsCards({ lists, pick, group, chosen, onChoose, facts }: Props) {
  const now = useNow(true)
  const shown = lists.map((list) => ({ ...list, files: pick(list.files), all: list.files }))
  if (shown.every(({ files }) => files.length === 0)) {
    return (
      <p className="note">
        <strong>
          No basin was found on {lists.map((list) => list.computer.name).join(' or ')}.
        </strong>{' '}
        Put the folder of your basin in <Workspace />. It then appears here by itself, after about a
        minute. The guide tells how to <Link to="/guide/prepare">prepare your data</Link>.
      </p>
    )
  }
  return shown
    .filter(({ files }) => files.length > 0)
    .map(({ computer, files, all, truncated }) => (
      <div key={computer.id} className="found">
        <p className="muted">
          Found in the runner's folder on {computer.name}
          {computer.basins_at && `, ${agoText(computer.basins_at, now)}`}.
          {truncated && ' There are more settings files than this list can show.'}
        </p>
        <div className="option-grid">
          {files.map((file) => (
            <label key={file.path} className={file.problem ? 'option off' : 'option'}>
              <input
                type="radio"
                name={group}
                checked={chosen === file.path}
                disabled={file.problem !== null}
                onChange={() => onChoose(file.path)}
                required
              />
              <span>
                <strong>{nameOf(file, all)}</strong>
                <span>{file.path}</span>
                {file.problem ? (
                  <span className="error">Cannot be used: {file.problem}</span>
                ) : (
                  facts?.(file)
                )}
              </span>
            </label>
          ))}
        </div>
      </div>
    ))
}

const Workspace = () => (
  <>
    the folder that <code>workspace</code> names in <code>~/.config/rffm/runner.toml</code>
  </>
)

/** Why a basin can be missing, with a way to type its path. */
export function NotInList({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <details className="not-in-list" open={open}>
      <summary>My basin is not in the list</summary>
      <p>
        The runner looks once a minute in <Workspace />, and up to five folders below it. A settings
        file ends in <code>.json</code>. Links to other places are not followed. When the file is
        there, you can also type its path.
      </p>
      {children}
    </details>
  )
}

/** Says before the start that a typed settings file is not on the computer, or is broken. */
export function PathNote({ path, computers }: { path: string; computers?: Computer[] }) {
  const problem = pathProblem(path, computers)
  if (!problem) return null
  const names = (some: Computer[]) => some.map((computer) => computer.name).join(' and ')
  const silent = (computers ?? []).filter((computer) => !computer.basins)
  return (
    <div role="status" className="note failure">
      {problem.missing ? (
        <p>
          <strong>
            {path.trim()} was not found on{' '}
            {names((computers ?? []).filter((computer) => computer.basins))}.
          </strong>{' '}
          If you start now, it will probably fail at once. Choose a file from the list, or check the
          spelling and the capitals. A file that you just added is found after about a minute.
          {silent.length > 0 && ` ${names(silent)} gives no list, so the file may be there.`}
        </p>
      ) : (
        <p>
          <strong>{path.trim()} cannot be used.</strong> {problem.reason}
        </p>
      )}
    </div>
  )
}

/** For a computer that is linked but gives no list. */
export function NoList({ names }: { names: string[] }) {
  if (names.length === 0) return null
  return (
    <p className="note">
      You can choose from a list here when the runner on {names.join(' and ')} sends one.{' '}
      <Link to="/guide/install">Update the model and the runner</Link>, and check that{' '}
      <code>share_basin_list</code> is not <code>false</code> in{' '}
      <code>~/.config/rffm/runner.toml</code>. Until then, type the path of the settings file.
    </p>
  )
}
