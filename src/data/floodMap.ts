import { damaged, isNumber, isObject, object, ResultsFileError, type Json } from './resultsFile'

export interface FloodGauge {
  name: string
  /** Who measures there, and the number of the gauge. */
  source?: string
  lon: number
  lat: number
  /** Highest water level, m above the vertical datum of the map; null where not known. */
  peak_measured_m: number | null
  peak_simulated_m: number | null
}

export interface Bounds {
  west: number
  south: number
  east: number
  north: number
}

/** Largest depths of a flood as a grey picture in web mercator, one value per pixel. */
export interface DepthLayer extends Bounds {
  image: string
  /** Depth in m of one grey value. 0 is dry. */
  step_m: number
  /** Thinner water was left out, m. */
  lowest_m: number
}

/** A flood that the map page can show. It names no river or place in the code. */
export interface FloodMapData {
  title: string
  model: string
  vertical_datum: string
  depth: DepthLayer
  /** The river at its usual flow, longitude and latitude. */
  river: { type: 'MultiPolygon'; coordinates: number[][][][] }
  gauges: FloodGauge[]
  /** The simulated period, on the clock of the model. Only a run of a modeler has these parts. */
  start?: string
  end?: string
  summary?: { flooded_area_km2: number; max_depth_m: number }
  /** The river flow that went in, and the model that calculated it. */
  inflow?: FloodInflow
}

export interface FloodInflow {
  title: string
  model: string
  start: string
  dt_hours: number
  points: { name: string; q_m3s: number[] }[]
}

export interface DepthGrid {
  width: number
  height: number
  values: Uint8Array
  layer: DepthLayer
}

/** The layers that the page can switch on and off. */
export const FLOOD_LAYERS = ['background', 'depth', 'river', 'gauges'] as const
export type FloodLayer = (typeof FLOOD_LAYERS)[number]

/** The highest grey value stands for this depth and everything deeper. */
export const HIGHEST_VALUE = 255

/** Colours by depth in m. Each class starts at `from`; the lowest one at the thinnest water. */
export const DEPTH_CLASSES = [
  { from: 0, label: 'up to 0.5 m', color: '#c6dbef' },
  { from: 0.5, label: '0.5 to 1 m', color: '#9ecae1' },
  { from: 1, label: '1 to 2 m', color: '#6baed6' },
  { from: 2, label: '2 to 4 m', color: '#3182bd' },
  { from: 4, label: '4 to 6 m', color: '#08519c' },
  { from: 6, label: 'more than 6 m', color: '#08264f' },
] as const

export function depthColor(depth: number): string {
  return DEPTH_CLASSES.findLast((c) => depth >= c.from)?.color ?? DEPTH_CLASSES[0].color
}

const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360))

/** Depth in m at a place: 0 where it stays dry, null outside the picture. */
export function depthAt(grid: DepthGrid, lon: number, lat: number): number | null {
  const { west, east, north, south, step_m } = grid.layer
  const across = (lon - west) / (east - west)
  const down = (mercatorY(north) - mercatorY(lat)) / (mercatorY(north) - mercatorY(south))
  if (!(across >= 0 && across < 1 && down >= 0 && down < 1)) return null
  const column = Math.floor(across * grid.width)
  const row = Math.floor(down * grid.height)
  return (grid.values[row * grid.width + column] ?? 0) * step_m
}

export function depthText(grid: DepthGrid, lon: number, lat: number): string {
  const depth = depthAt(grid, lon, lat)
  if (depth === null) return 'Outside the area of this map'
  if (depth === 0) return `Dry, or less than ${grid.layer.lowest_m} m of water`
  const highest = HIGHEST_VALUE * grid.layer.step_m
  return depth >= highest ? `At least ${highest.toFixed(1)} m deep` : `${depth.toFixed(1)} m deep`
}

/** The pixels of the coloured layer, RGBA. Dry places are transparent. */
export function depthPixels(grid: DepthGrid): Uint8ClampedArray<ArrayBuffer> {
  // One colour per grey value, so that each pixel is only a look-up
  const colors = Array.from({ length: HIGHEST_VALUE + 1 }, (_, value) => {
    const color = parseInt(depthColor(value * grid.layer.step_m).slice(1), 16)
    return [color >> 16, (color >> 8) & 255, color & 255] as const
  })
  const pixels = new Uint8ClampedArray(grid.values.length * 4)
  grid.values.forEach((value, i) => {
    if (value === 0) return
    pixels.set(colors[value]!, i * 4)
    pixels[i * 4 + 3] = 255
  })
  return pixels
}

function text(parent: Json, key: string): string {
  const value = parent[key]
  if (typeof value !== 'string') throw damaged(`“${key}” is missing`)
  return value
}

function number(parent: Json, key: string): number {
  const value = parent[key]
  if (!isNumber(value)) throw damaged(`“${key}” is not a number`)
  return value
}

function readInflow(data: Json): FloodInflow | undefined {
  if (!isObject(data.inflow)) return undefined
  const { inflow } = data
  if (!Array.isArray(inflow.points)) throw damaged('the inflow has no points')
  return {
    title: text(inflow, 'title'),
    model: text(inflow, 'model'),
    start: text(inflow, 'start'),
    dt_hours: number(inflow, 'dt_hours'),
    points: inflow.points.map((point: unknown) => {
      if (!isObject(point) || !Array.isArray(point.q_m3s) || !point.q_m3s.every(isNumber)) {
        throw damaged('the inflow has no flow')
      }
      return { name: text(point, 'name'), q_m3s: point.q_m3s as number[] }
    }),
  }
}

/** Checks a flood map that was read as JSON. */
export function readFloodMap(data: unknown): FloodMapData {
  if (!isObject(data) || data.format !== 'rffm-flood-map') {
    throw new ResultsFileError('This is not a flood map.')
  }
  if (data.schema !== 1) {
    throw new ResultsFileError(
      `This flood map has format version ${String(data.schema)}, and this page reads version 1.`,
    )
  }
  const depth = object(data, 'depth')
  const river = object(data, 'river')
  if (river.type !== 'MultiPolygon' || !Array.isArray(river.coordinates)) {
    throw damaged('“river” is not an outline')
  }
  if (!Array.isArray(data.gauges)) throw damaged('“gauges” is not a list')
  const layer: DepthLayer = {
    image: text(depth, 'image'),
    step_m: number(depth, 'step_m'),
    lowest_m: number(depth, 'lowest_m'),
    west: number(depth, 'west'),
    east: number(depth, 'east'),
    north: number(depth, 'north'),
    south: number(depth, 'south'),
  }
  if (!(layer.west < layer.east && layer.south < layer.north && layer.step_m > 0)) {
    throw damaged('the place of the depths is not right')
  }
  const summary = isObject(data.summary) ? data.summary : undefined
  return {
    ...(typeof data.start === 'string' && { start: data.start }),
    ...(typeof data.end === 'string' && { end: data.end }),
    ...(summary && {
      summary: {
        flooded_area_km2: number(summary, 'flooded_area_km2'),
        max_depth_m: number(summary, 'max_depth_m'),
      },
    }),
    ...(isObject(data.inflow) && { inflow: readInflow(data) }),
    title: text(data, 'title'),
    model: text(data, 'model'),
    vertical_datum: text(data, 'vertical_datum'),
    depth: layer,
    river: river as unknown as FloodMapData['river'],
    gauges: data.gauges.map((gauge: unknown) => {
      if (!isObject(gauge)) throw damaged('a gauge is not complete')
      const peak = (key: string) => (isNumber(gauge[key]) ? gauge[key] : null)
      return {
        name: text(gauge, 'name'),
        source: typeof gauge.source === 'string' ? gauge.source : undefined,
        lon: number(gauge, 'lon'),
        lat: number(gauge, 'lat'),
        peak_measured_m: peak('peak_measured_m'),
        peak_simulated_m: peak('peak_simulated_m'),
      }
    }),
  }
}

/** The grey values of a picture, as they are in the file. */
async function readDepths(blob: Blob, layer: DepthLayer): Promise<DepthGrid> {
  const picture = await createImageBitmap(blob, {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  })
  const { width, height } = picture
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const context = canvas.getContext('2d', { willReadFrequently: true })
  if (!context) throw new Error('This browser cannot read the depths.')
  context.drawImage(picture, 0, 0)
  picture.close()
  const pixels = context.getImageData(0, 0, width, height).data
  const values = new Uint8Array(width * height)
  for (let i = 0; i < values.length; i++) values[i] = pixels[i * 4]!
  return { width, height, values, layer }
}

export interface LoadedFloodMap {
  data: FloodMapData
  grid: DepthGrid
}

/** Loads a flood map and its depths. The picture lies beside the file that names it. */
export async function loadFloodMap(url: string, signal?: AbortSignal): Promise<LoadedFloodMap> {
  const get = async (address: string) => {
    const answer = await fetch(address, { signal })
    if (!answer.ok) throw new Error(`Could not load the flood map (HTTP ${answer.status})`)
    return answer
  }
  const data = readFloodMap(await (await get(url)).json())
  const picture = await get(url.slice(0, url.lastIndexOf('/') + 1) + data.depth.image)
  return { data, grid: await readDepths(await picture.blob(), data.depth) }
}

const PICTURE = 'data:image/png;base64,'

/** Opens the results of a run, which hold the picture themselves. */
export async function openFloodMap(content: unknown): Promise<LoadedFloodMap> {
  const data = readFloodMap(content)
  if (!data.depth.image.startsWith(PICTURE)) throw damaged('the picture with the depths is missing')
  let bytes: Uint8Array<ArrayBuffer>
  try {
    bytes = Uint8Array.from(atob(data.depth.image.slice(PICTURE.length)), (c) => c.charCodeAt(0))
  } catch {
    throw damaged('the picture with the depths cannot be read')
  }
  return { data, grid: await readDepths(new Blob([bytes], { type: 'image/png' }), data.depth) }
}
