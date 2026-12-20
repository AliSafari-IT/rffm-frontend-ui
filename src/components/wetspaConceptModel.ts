// Geometry and synthetic data behind the animated WetSpa concept figure.
// Everything is deterministic, so the figure is the same on every render and in tests.

export const GRID = 16

export type LandUse = 'forest' | 'grass' | 'crop' | 'urban'

export interface GridCell {
  i: number
  j: number
  /** Elevation after pit filling, lowest cell = 0. */
  z: number
  /** Index of the downstream cell (D8), -1 at the outlet. */
  down: number
  /** Number of cells draining through this one, itself included. */
  acc: number
  landUse: LandUse
}

export interface Catchment {
  cells: GridCell[]
  outlet: number
  zMax: number
}

const idx = (i: number, j: number) => i * GRID + j

function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Centre line of the main valley, as a j coordinate for each row i. */
function valleyJ(i: number) {
  return 5 + 7 * (i / (GRID - 1)) + 1.5 * Math.sin(i * 0.75)
}

function distToSegment(px: number, py: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax
  const dy = by - ay
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)))
  return Math.hypot(px - ax - t * dx, py - ay - t * dy)
}

function rawElevation(i: number, j: number) {
  const upValley = GRID - 1 - i
  const valley = Math.abs(j - valleyJ(i))
  const noise =
    0.9 * Math.sin(i * 1.3 + j * 0.7) +
    0.7 * Math.cos(i * 0.5 - j * 1.1) +
    0.5 * Math.sin(i * 2.1 + j * 1.9)
  // Two side valleys that feed the main river.
  const tribA = distToSegment(i, j, 2, 15, 10, valleyJ(10))
  const tribB = distToSegment(i, j, 3, 0, 9, valleyJ(9))
  const carve = 5 * Math.exp(-((tribA / 1.4) ** 2)) + 4 * Math.exp(-((tribB / 1.4) ** 2))
  return 1.15 * upValley + 2.1 * valley ** 1.15 + 1.3 * noise - carve + 20
}

function neighbours(c: number) {
  const i = Math.floor(c / GRID)
  const j = c % GRID
  const out: number[] = []
  for (let di = -1; di <= 1; di++) {
    for (let dj = -1; dj <= 1; dj++) {
      if (di === 0 && dj === 0) continue
      const ni = i + di
      const nj = j + dj
      if (ni >= 0 && ni < GRID && nj >= 0 && nj < GRID) out.push(idx(ni, nj))
    }
  }
  return out
}

/**
 * Builds a small synthetic catchment the way WetSpa's GIS preprocessing does:
 * fill the pits of a DEM, take the steepest-descent (D8) flow direction of each cell and
 * count the cells that drain through each one.
 */
export function buildCatchment(): Catchment {
  const n = GRID * GRID
  const outlet = idx(GRID - 1, Math.round(valleyJ(GRID - 1)))
  const z = Array.from({ length: n }, (_, c) => rawElevation(Math.floor(c / GRID), c % GRID))

  // Priority flood from the outlet: every cell ends up draining to it.
  const filled = z.slice()
  const seen = new Array<boolean>(n).fill(false)
  const open = [outlet]
  seen[outlet] = true
  while (open.length > 0) {
    let k = 0
    for (let m = 1; m < open.length; m++) if (filled[open[m]!]! < filled[open[k]!]!) k = m
    const c = open.splice(k, 1)[0]!
    for (const nb of neighbours(c)) {
      if (seen[nb]) continue
      seen[nb] = true
      filled[nb] = Math.max(filled[nb]!, filled[c]! + 0.05)
      open.push(nb)
    }
  }

  const down = Array.from({ length: n }, (_, c) => {
    if (c === outlet) return -1
    let best = -1
    let bestSlope = 0
    for (const nb of neighbours(c)) {
      const dist =
        Math.floor(nb / GRID) !== Math.floor(c / GRID) && nb % GRID !== c % GRID ? 1.414 : 1
      const slope = (filled[c]! - filled[nb]!) / dist
      if (slope > bestSlope) {
        bestSlope = slope
        best = nb
      }
    }
    return best
  })

  const acc = new Array<number>(n).fill(1)
  const order = Array.from({ length: n }, (_, c) => c).sort((a, b) => filled[b]! - filled[a]!)
  for (const c of order) if (down[c]! >= 0) acc[down[c]!]! += acc[c]!

  const zMin = Math.min(...filled)
  const zMax = Math.max(...filled) - zMin
  const oi = Math.floor(outlet / GRID)
  const oj = outlet % GRID

  const cells = Array.from({ length: n }, (_, c): GridCell => {
    const i = Math.floor(c / GRID)
    const j = c % GRID
    const h = (filled[c]! - zMin) / zMax
    const r = hash(i, j)
    let landUse: LandUse = r < 0.5 ? 'crop' : 'grass'
    if (h > 0.5 || (h > 0.36 && r < 0.45)) landUse = 'forest'
    else if (Math.hypot(i - oi, j - oj) < 4.2 && r < 0.62) landUse = 'urban'
    return { i, j, z: filled[c]! - zMin, down: down[c]!, acc: acc[c]!, landUse }
  })

  return { cells, outlet, zMax }
}

/** Cells from `start` down to the outlet, following the flow directions. */
export function flowPath(catchment: Catchment, start: number) {
  const path = [start]
  let c = start
  while (catchment.cells[c]!.down >= 0 && path.length <= GRID * GRID) {
    c = catchment.cells[c]!.down
    path.push(c)
  }
  return path
}

/**
 * Flow-path unit response of WetSpa's diffusive-wave routing (Liu et al., 2003): a first
 * passage time distribution with mean flow time t0 and standard deviation sigma.
 */
export function unitResponse(t: number, t0: number, sigma: number) {
  if (t <= 0) return 0
  return (
    (1 / (sigma * Math.sqrt((2 * Math.PI * t ** 3) / t0 ** 3))) *
    Math.exp(-((t - t0) ** 2) / ((2 * sigma ** 2 * t) / t0))
  )
}

export interface StormHydrograph {
  rain: number[]
  surface: number[]
  interflow: number[]
  baseflow: number[]
}

/** An illustrative 72-hour storm and the outlet response split into its three flow components. */
export function stormHydrograph(hours = 72): StormHydrograph {
  const rain = Array.from({ length: hours }, (_, t) =>
    t < 4 || t > 32
      ? 0
      : Math.round(
          (11 * Math.exp(-(((t - 13) / 4) ** 2)) + 5 * Math.exp(-(((t - 25) / 2.6) ** 2))) * 10,
        ) / 10,
  )
  const convolve = (t0: number, sigma: number, share: number) =>
    Array.from({ length: hours }, (_, t) => {
      let q = 0
      for (let k = 0; k <= t; k++) q += rain[k]! * share * unitResponse(t - k + 0.5, t0, sigma)
      return q
    })
  const surface = convolve(5, 2.4, 3.2)
  const interflow = convolve(15, 7, 1.4)
  let storage = 60
  const baseflow = rain.map((r) => {
    storage += 0.35 * r - 0.025 * storage
    return 0.025 * storage * 2.2
  })
  return { rain, surface, interflow, baseflow }
}
