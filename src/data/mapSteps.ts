/** The result of a map step (rffm-data-pipeline docs/steps.md, "Results file"). */
import { damaged, isNumber, isObject, ResultsFileError, type Json } from './resultsFile'

export type StepStatus = 'todo' | 'waiting' | 'done' | 'outdated'
export type OptionValue = string | number | boolean | [number, number] | null
export type Choices = Record<string, OptionValue>

export interface StepOption {
  /** As in maps.toml, such as terrain.outlet. */
  key: string
  label: string
  type: 'number' | 'whole' | 'text' | 'date' | 'choice' | 'file' | 'point' | 'yesno'
  default: OptionValue
  unit: string
  help: string
  min: number | null
  max: number | null
  required: boolean
  choices: string[]
  value: OptionValue
}

export interface MapNote {
  title: string
  unit: string
  /** In the folder of the project. null: the map is only shown, and not kept. */
  file: string | null
}

export interface StepDone {
  at: string
  seconds: number
  maps: Record<string, MapNote>
  files: string[]
  facts: [label: string, value: string][]
  notes: string[]
  info: Json
}

export interface MapStep {
  name: string
  title: string
  about: string
  optional: boolean
  status: StepStatus
  /** Why it waits, or must be done again. */
  why: string
  options: StepOption[]
  done: StepDone | null
}

export interface MapProjectState {
  name: string
  model: string
  crs: string | null
  steps: MapStep[]
  /** The data files in the folder of the project. */
  files: string[]
}

/** A map, thinned to at most a few hundred cells a side. */
export interface MapPreview {
  name: string
  title: string
  unit: string
  /** Best shown on a logarithmic scale. */
  log: boolean
  kind: 'values' | 'classes' | 'directions'
  /** Of the whole map. null: the map has no values at all. */
  min: number | null
  max: number | null
  /** Cells of the map with a value. */
  cells: number
  ncols: number
  nrows: number
  cellsize: number
  xll: number
  yll: number
  /** One cell of the preview stands for this many cells a side. */
  block: number
  width: number
  height: number
  numbers: Uint16Array
}

export interface MapStepResult {
  step: string
  project: MapProjectState
  previews: MapPreview[]
}

const EMPTY = 65535
const MAX_SIDE = 2000

/** Checks the file as far as the page depends on it. */
export function readMapStep(file: unknown): MapStepResult {
  if (!isObject(file) || file.format !== 'rffm-map-step') {
    throw new ResultsFileError('This is not the result of a map step.')
  }
  if (file.schema !== 1) {
    throw new ResultsFileError('This map step needs a newer version of the website.')
  }
  const { project, previews } = file
  if (!isObject(project) || !Array.isArray(project.steps) || !Array.isArray(previews)) {
    throw damaged('it has no project')
  }
  for (const step of project.steps as unknown[]) {
    if (!isObject(step) || typeof step.name !== 'string' || !Array.isArray(step.options)) {
      throw damaged('a step is not complete')
    }
  }
  return {
    step: String(file.step),
    project: project as unknown as MapProjectState,
    previews: previews.map(readPreview),
  }
}

function readPreview(raw: unknown): MapPreview {
  if (!isObject(raw) || typeof raw.data !== 'string') throw damaged('a map has no data')
  const { width, height, cellsize, block, xll, yll, nrows, ncols } = raw
  const numbers = [width, height, cellsize, block, xll, yll, nrows, ncols]
  if (!numbers.every(isNumber)) throw damaged('the size of a map is missing')
  const [w, h] = [width as number, height as number]
  if (!(w > 0 && h > 0 && w <= MAX_SIDE && h <= MAX_SIDE)) throw damaged('a map has a wrong size')
  const { data, ...rest } = raw
  return { ...rest, numbers: decode(data, w * h) } as unknown as MapPreview
}

function decode(data: string, count: number): Uint16Array {
  let bytes: string
  try {
    bytes = atob(data)
  } catch {
    throw damaged('a map cannot be read')
  }
  if (bytes.length !== count * 2) throw damaged('a map is not complete')
  const out = new Uint16Array(count)
  for (let i = 0; i < count; i++) {
    out[i] = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8)
  }
  return out
}

/** The value of a cell of the preview. null: no data there, or outside the map. */
export function valueAt(map: MapPreview, column: number, row: number): number | null {
  if (column < 0 || row < 0 || column >= map.width || row >= map.height) return null
  const n = map.numbers[row * map.width + column] ?? EMPTY
  if (n === EMPTY || map.min === null || map.max === null) return null
  return map.kind === 'values' ? map.min + (n * (map.max - map.min)) / (EMPTY - 1) : n
}

/** The place on the ground of a point in the preview, counted in its cells from the top left. */
export function placeAt(map: MapPreview, column: number, row: number): [x: number, y: number] {
  const size = map.block * map.cellsize
  return [map.xll + column * size, map.yll + map.nrows * map.cellsize - row * size]
}

export function cellOf(map: MapPreview, [x, y]: [number, number]): [column: number, row: number] {
  const size = map.block * map.cellsize
  return [(x - map.xll) / size, (map.yll + map.nrows * map.cellsize - y) / size]
}

/** Eight colours that are told apart, also with a colour deficiency. The order is fixed. */
const CLASS_COLOURS = [
  '#257de0',
  '#f47230',
  '#00b894',
  '#f2a600',
  '#ee7fac',
  '#008a17',
  '#6a4ce2',
  '#ec4647',
]

/** ArcInfo codes of the flow directions, clockwise from the east. y goes down, as on a screen. */
export const DIRECTIONS = [
  { code: 1, name: 'east', dx: 1, dy: 0 },
  { code: 2, name: 'south-east', dx: 1, dy: 1 },
  { code: 4, name: 'south', dx: 0, dy: 1 },
  { code: 8, name: 'south-west', dx: -1, dy: 1 },
  { code: 16, name: 'west', dx: -1, dy: 0 },
  { code: 32, name: 'north-west', dx: -1, dy: -1 },
  { code: 64, name: 'north', dx: 0, dy: -1 },
  { code: 128, name: 'north-east', dx: 1, dy: -1 },
].map((each, i) => ({ ...each, colour: CLASS_COLOURS[i]! }))

/** One hue, from light for low to dark for high. */
export const RAMP = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e']

type Colour = [red: number, green: number, blue: number]
const parts = (hex: string) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Colour

function rampColour(share: number): Colour {
  const at = Math.min(1, Math.max(0, share)) * (RAMP.length - 1)
  const i = Math.min(RAMP.length - 2, Math.floor(at))
  const [a, b] = [parts(RAMP[i]!), parts(RAMP[i + 1]!)]
  return a.map((from, k) => Math.round(from + (b[k]! - from) * (at - i))) as Colour
}

/** Where a value stands between the lowest (0) and the highest (1) one of the map. */
function shareOf(map: MapPreview, value: number): number {
  const { min, max } = map
  if (min === null || max === null || max <= min) return 0.5
  if (!map.log) return (value - min) / (max - min)
  return Math.log1p(Math.max(0, value - min)) / Math.log1p(max - min)
}

/** The value in the middle of the colour scale. */
export function middleOf(map: MapPreview): number | null {
  if (map.min === null || map.max === null) return null
  const width = map.max - map.min
  return map.min + (map.log ? Math.expm1(Math.log1p(width) / 2) : width / 2)
}

export interface ClassColour {
  value: number
  colour: string
  /** Cells of the preview. */
  cells: number
}

/**
 * The classes with their colours. Up to eight get one each. With more, such as the subcatchments,
 * colours come back, but never for two classes that touch.
 */
export function classColours(map: MapPreview): ClassColour[] {
  if (map.kind === 'values') return []
  const { width, numbers } = map
  const cells = new Map<number, number>()
  const touches = new Map<number, Set<number>>()
  const meet = (a: number, b: number | undefined) => {
    if (b === undefined || a === b || a === EMPTY || b === EMPTY) return
    for (const [one, other] of [
      [a, b],
      [b, a],
    ] as const) {
      const known = touches.get(one)
      if (known) known.add(other)
      else touches.set(one, new Set([other]))
    }
  }
  numbers.forEach((n, i) => {
    if (n === EMPTY) return
    cells.set(n, (cells.get(n) ?? 0) + 1)
    if ((i + 1) % width) meet(n, numbers[i + 1])
    meet(n, numbers[i + width])
  })
  const values = [...cells.keys()].sort((a, b) => a - b)
  const used = new Map<number, number>()
  values.forEach((value, i) => {
    let colour = i % CLASS_COLOURS.length
    if (values.length > CLASS_COLOURS.length) {
      const taken = new Set([...(touches.get(value) ?? [])].map((other) => used.get(other)))
      for (let k = 0; k < CLASS_COLOURS.length && taken.has(colour); k++) {
        colour = (colour + 1) % CLASS_COLOURS.length
      }
    }
    used.set(value, colour)
  })
  return values.map((value) => ({
    value,
    colour:
      (map.kind === 'directions' && DIRECTIONS.find((d) => d.code === value)?.colour) ||
      CLASS_COLOURS[used.get(value)!]!,
    cells: cells.get(value)!,
  }))
}

/** The picture of the map, four bytes a cell. Cells without data are transparent. */
export function paint(map: MapPreview): Uint8ClampedArray<ArrayBuffer> {
  const out = new Uint8ClampedArray(map.width * map.height * 4)
  const colours = new Map(classColours(map).map((each) => [each.value, parts(each.colour)]))
  map.numbers.forEach((n, i) => {
    if (n === EMPTY) return
    const value = valueAt(map, i % map.width, Math.floor(i / map.width))
    if (value === null) return
    const colour = map.kind === 'values' ? rampColour(shareOf(map, value)) : colours.get(n)
    if (colour) out.set([...colour, 255], i * 4)
  })
  return out
}

/** Short, with the digits that matter. */
export function valueText(map: Pick<MapPreview, 'kind' | 'unit'>, value: number | null): string {
  if (value === null) return 'no data'
  if (map.kind === 'directions') {
    const name = DIRECTIONS.find((d) => d.code === value)?.name
    return name ? `${value} (to the ${name})` : String(value)
  }
  const digits =
    Math.abs(value) >= 1000 || map.unit === 'cells'
      ? { maximumFractionDigits: 0 }
      : { maximumSignificantDigits: 4 }
  const text = value.toLocaleString('en', digits)
  return map.unit ? `${text} ${map.unit}` : text
}

export const isMapFile = (file: string) => /\.(asc|tiff?)$/i.test(file)

/** Turns what was typed into what the API takes. Empty: back to the default. */
export function typedValue(option: StepOption, text: string): OptionValue {
  const plain = text.trim()
  if (!plain) return null
  if (option.type === 'number' || option.type === 'whole') return Number(plain)
  if (option.type === 'yesno') return plain === 'true'
  if (option.type === 'point') {
    const [x, y] = plain.split(/[\s;,]+/).map(Number)
    return Number.isFinite(x) && Number.isFinite(y) ? [x!, y!] : null
  }
  return plain
}

export const shownValue = (value: OptionValue): string =>
  value === null ? '' : Array.isArray(value) ? value.join(' ') : String(value)

/** The step to go on with: the first one that is not done, and else the last one. */
export function nextStep(steps: MapStep[]): MapStep | undefined {
  return steps.find((step) => step.status !== 'done' && !step.optional) ?? steps.at(-1)
}
