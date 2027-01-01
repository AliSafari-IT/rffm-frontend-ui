/** Studies and experiments: types of the API, what a land-cover step tells, and texts for people. */
import type { components } from './api.generated'
import type { StepTable } from './mapSteps'
import { damaged, isObject, type Json } from './resultsFile'

type Schemas = components['schemas']
export type Study = Schemas['StudyOut']
export type StudyDetail = Schemas['StudyDetail']
export type StudyChange = Schemas['StudyChange']
export type Note = Schemas['NoteOut']
export type NewNote = Schemas['NewNote']
export type NewExperiment = Schemas['NewExperiment']
export type Experiment = Schemas['ExperimentOut']
export type Member = Schemas['MemberOut']
export type Evidence = Schemas['Evidence']
export type LandCover = Schemas['LandCover']
export type NewAnalysis = Schemas['NewAnalysis']
export type Analysis = Schemas['AnalysisOut']
export type PointComparison = Schemas['PointComparison']
export type Change = Schemas['Change']
export type Point = Schemas['Point']

/** The name that the API gives to the outlet of the whole basin. */
export const BASIN_OUTLET = 'basin_outlet'
export const pointTitle = ({ name, subbasin }: { name: string; subbasin: number | null }) =>
  subbasin === null ? 'Outlet of the basin' : `${name} (outlet of subbasin ${subbasin})`

export const KIND_TEXTS: Record<Note['kind'], { one: string; many: string; help: string }> = {
  hypothesis: {
    one: 'hypothesis',
    many: 'Hypotheses',
    help: 'What you expect, before you see results.',
  },
  assumption: {
    one: 'assumption',
    many: 'Assumptions',
    help: 'What you take as true without testing it here.',
  },
  interpretation: {
    one: 'interpretation',
    many: 'Interpretation',
    help: 'What you think that the results mean.',
  },
  limitation: {
    one: 'limitation',
    many: 'Limitations',
    help: 'What this study cannot show.',
  },
}

export interface CoverClass {
  number: number
  name: string | null
}

/** Where the land cover of a project can change (rffm-data-pipeline docs/land-cover.md). */
export interface Places {
  /** The settings file of the model, in the folder of the project. */
  config: string
  classes: (CoverClass & { area_km2: number })[]
  all_classes: CoverClass[]
  gauges: Point[]
  /** Subbasins whose water leaves the basin. */
  outlets: number[]
  translations: string[]
  /** The kinds of change that the map tool knows. Older ones do not tell. */
  methods?: string[]
  limitations: string[]
}

export type LandCoverAnswer =
  { kind: 'places'; places: Places } | { kind: 'alternative'; manifest: LandCover }

/** Checks the part about the land cover as far as the pages depend on it. */
export function readLandCover(raw: unknown): LandCoverAnswer | undefined {
  if (raw === undefined || raw === null) return undefined
  if (!isObject(raw)) throw damaged('its land cover cannot be read')
  const lists = (from: Json, ...keys: string[]) => keys.every((key) => Array.isArray(from[key]))
  if (raw.kind === 'places') {
    const complete = lists(
      raw,
      'classes',
      'all_classes',
      'gauges',
      'outlets',
      'translations',
      'limitations',
    )
    if (typeof raw.config !== 'string' || !complete) throw damaged('its land cover is not complete')
    if (raw.methods !== undefined && !lists(raw, 'methods')) {
      throw damaged('its land cover is not complete')
    }
    return { kind: 'places', places: raw as unknown as Places }
  }
  const { manifest } = raw
  if (
    !isObject(manifest) ||
    typeof manifest.name !== 'string' ||
    !isObject(manifest.change) ||
    !isObject(manifest.selection) ||
    !lists(manifest, 'classes', 'maps', 'transitions', 'limitations')
  ) {
    throw damaged('its land cover is not complete')
  }
  return { kind: 'alternative', manifest: manifest as unknown as LandCover }
}

export const className = ({ number, name }: CoverClass) => name ?? `Class ${number}`

const RANGE = /^(\d{1,6})(?:-(\d{1,6}))?$/

/** The numbers in a text such as "1-3, 7". null: it is not such a text. */
export function subbasinsOf(text: string): number[] | null {
  const found = new Set<number>()
  for (const part of text.split(',').map((each) => each.trim())) {
    if (part === '') continue
    const [, from, to] = RANGE.exec(part) ?? []
    if (from === undefined) return null
    const [first, last] = [Number(from), Number(to ?? from)]
    if (last < first || last - first > 10_000) return null
    for (let n = first; n <= last; n++) found.add(n)
  }
  return [...found].sort((a, b) => a - b)
}

/** A subbasin is added, or taken out when it was there. */
export function toggled(text: string, subbasin: number): string {
  const now = subbasinsOf(text) ?? []
  return listText(
    now.includes(subbasin) ? now.filter((each) => each !== subbasin) : [...now, subbasin],
  )
}

/** The other way round: "1-3, 7" for 1, 2, 3 and 7. */
export function listText(numbers: readonly number[]): string {
  const parts: [first: number, last: number][] = []
  for (const number of [...numbers].sort((a, b) => a - b)) {
    const part = parts.at(-1)
    if (part && number === part[1] + 1) part[1] = number
    else parts.push([number, number])
  }
  return parts.map(([first, last]) => (first === last ? first : `${first}-${last}`)).join(', ')
}

const columnOf = (table: StepTable | undefined, key: string) =>
  table?.columns.findIndex((column) => column.key === key) ?? -1

/** These subbasins and all whose water comes through them, as the map tool finds them. */
export function withUpstream(table: StepTable | undefined, subbasins: number[]): number[] {
  const to = columnOf(table, 'flows_to')
  const found = new Set(subbasins)
  for (let before = -1; to >= 0 && before !== found.size;) {
    before = found.size
    for (const row of table!.rows) {
      if (typeof row[0] === 'number' && found.has(row[to] as number)) found.add(row[0])
    }
  }
  return [...found].sort((a, b) => a - b)
}

/** How much of a land cover there is in these subbasins, km². undefined: the table does not tell. */
export function areaIn(
  table: StepTable | undefined,
  number: number,
  subbasins: number[],
): number | undefined {
  const [area, share] = [columnOf(table, 'area_km2'), columnOf(table, `class_${number}`)]
  if (area < 0 || share < 0) return undefined
  const chosen = new Set(subbasins)
  return table!.rows
    .filter(([id]) => chosen.has(id as number))
    .reduce((sum, row) => sum + (Number(row[area]) * Number(row[share])) / 100, 0)
}

/** A name for a folder, from a title. */
export const folderName = (title: string) =>
  title
    .toLowerCase()
    .normalize('NFKD')
    .replaceAll(/[^a-z0-9]+/g, '_')
    .replaceAll(/^_+|_+$/g, '')
    .slice(0, 40)
    .replace(/_+$/, '')

/** At most four digits that say something, without a power of ten. */
export function numberText(value: number): string {
  if (value === 0) return '0'
  const size = Math.abs(value)
  if (size >= 1000) return Math.round(value).toLocaleString('en')
  if (size < 0.001) return value.toExponential(1)
  return String(Number(value.toPrecision(size >= 100 ? 4 : 3)))
}

export function probabilityText(p: number | null): string {
  if (p === null) return '–'
  return p < 0.001 ? 'below 0.001' : p.toFixed(3)
}

const signed = (value: number, text: string) => (value > 0 ? `+${text}` : text.replace('-', '−'))

export const percentText = (percent: number | null) =>
  percent === null
    ? 'no percentage: the baseline is 0'
    : `${signed(percent, percent.toFixed(Math.abs(percent) < 10 ? 1 : 0))} %`
export const differenceText = (value: number) => signed(value, numberText(value))

/** Later than the baseline is above zero. */
export function shiftText(hours: number): string {
  if (hours === 0) return 'same time'
  return `${numberText(Math.abs(hours))} h ${hours > 0 ? 'later' : 'earlier'}`
}

/** The times of a comparison have no zone: they are those of the input data. */
export const momentText = (time: string) =>
  time.slice(0, 16).replace('T', ' ').replace(' 00:00', '')

const isFinished = ({ run }: Experiment['members'][number]) => run?.status === 'succeeded'

/** The baseline and at least one alternative are finished. */
export const isReady = ({ members }: Experiment) =>
  members.some((member) => member.position === 0 && isFinished(member)) &&
  members.filter(isFinished).length > 1

/** The titles of what a comparison has to leave out now. */
export const unfinished = ({ members }: Experiment): string[] =>
  members.filter((member) => !isFinished(member)).map(({ title }) => title)

export const needsRuns = (experiment: Experiment) =>
  experiment.members.some(({ run }) => !run || ['failed', 'cancelled'].includes(run.status))

/** The runs of an experiment need a runner that tells what the model read. */
export const PROVENANCE = 'provenance'
