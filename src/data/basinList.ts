/** The settings files that the runners found on the computers of this person. */
import { folderOf, type Computer, type SettingsFile } from './api'
import { dayText } from './dates'

export interface BasinList {
  computer: Computer
  files: SettingsFile[]
  truncated: boolean
}

/**
 * The computers that tell what they have. A path that several have is only in the first list,
 * because a run names the path and not the computer.
 */
export function basinLists(computers: Computer[] | undefined): BasinList[] {
  const listed = new Set<string>()
  return (computers ?? []).flatMap((computer) => {
    if (!computer.basins) return []
    const { settings, truncated } = computer.basins
    const files = settings.filter((file) => !listed.has(file.path))
    for (const file of files) listed.add(file.path)
    return [{ computer, files, truncated }]
  })
}

export const settingsFiles = (computers: Computer[] | undefined): SettingsFile[] =>
  basinLists(computers).flatMap((list) => list.files)

/** Why a run of this file would probably fail, as far as the lists tell. */
export type PathProblem = { missing: true } | { missing: false; reason: string }

/** Checks a typed path. null: nothing is wrong, or no computer gives a list. */
export function pathProblem(typed: string, computers: Computer[] | undefined): PathProblem | null {
  const path = typed.trim()
  const lists = basinLists(computers)
  // Until the ending is there, somebody is still typing.
  if (!lists.length || !/\.json$/i.test(path)) return null
  const files = lists.flatMap((list) => list.files)
  const file = files.find((each) => each.path === path)
  if (!file) return { missing: true }
  return file.problem ? { missing: false, reason: file.problem } : null
}

/** For the pattern of an input with the path of a settings file. */
export const SETTINGS_PATTERN = '.*\\.[Jj][Ss][Oo][Nn]\\s*'

const calibrationDay = (path: string) =>
  /(?:^|\/)calibrations\/(\d{4}-\d{2}-\d{2})/.exec(path)?.[1] ?? ''

/** Each basin with its scenarios and its calibrations after it, the newest calibration first. */
export function byBasin(files: SettingsFile[]): SettingsFile[] {
  const basins = files.filter((file) => file.kind === 'basin')
  const others = files
    .filter((file) => file.kind !== 'basin')
    .sort(
      (a, b) =>
        b.kind.localeCompare(a.kind) ||
        calibrationDay(b.path).localeCompare(calibrationDay(a.path)),
    )
  const paths = new Set(basins.map((basin) => basin.path))
  return [
    ...basins.flatMap((basin) => [basin, ...others.filter((file) => file.basin === basin.path)]),
    ...others.filter((file) => file.basin === null || !paths.has(file.basin)),
  ]
}

/** What people call it. The path stands below it, so two may have the same name. */
export function nameOf(file: SettingsFile, files: SettingsFile[]): string {
  const own = file.title ?? folderOf(file.path)
  if (file.kind === 'basin') return own
  const parent = files.find((other) => other.path === file.basin)
  const basin = parent ? nameOf({ ...parent, kind: 'basin' }, files) : own
  if (file.kind === 'calibrated') {
    const day = calibrationDay(file.path)
    return `${basin}, calibrated${day && ` ${dayText(day)}`}`
  }
  // A scenario has the title of its basin, unless it gives its own.
  if (file.title && file.title !== parent?.title) return file.title
  return `${basin}, scenario ${file.path.replace(/^.*\/|\.json$/g, '')}`
}
