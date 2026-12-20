/**
 * A small, real calibration problem for the calibration concept figure.
 *
 * Rain is split between a fast and a slow linear reservoir (65 % / 35 %); the two
 * recession constants kFast and kSlow are calibrated against synthetic "observed"
 * discharge. Swapping the two constants gives a second, worse fit, so the objective
 * surface has a local minimum next to the global one: the reason for multi-start search.
 * The trajectories drawn in the figure are computed here by Gauss–Marquardt–Levenberg
 * from Sobol starting points, the method used with pestpp-glm.
 */

export const STEPS = 72
export const K_MIN = 0.01
export const K_MAX = 1
export const TRUTH = { kFast: 0.45, kSlow: 0.04 }
const FAST_SHARE = 0.65
export const LAMBDA = 0.3

/** Deterministic pseudo-random numbers (mulberry32) so the figure is the same every time. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function gauss(r: () => number) {
  const u = Math.max(r(), 1e-12)
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r())
}

/** Hourly rain (mm): three storms of different size. */
export const rain: number[] = Array.from({ length: STEPS }, (_, t) => {
  const storm = (t0: number, peak: number, w: number) => peak * Math.exp(-0.5 * ((t - t0) / w) ** 2)
  const v = storm(6, 14, 1.6) + storm(30, 6, 2.2) + storm(49, 20, 1.3)
  return v < 0.15 ? 0 : Math.round(v * 10) / 10
})

export function simulate(kFast: number, kSlow: number): number[] {
  let sf = 0
  let ss = 6 // slow store starts part full: some baseflow at the start
  const q: number[] = []
  for (const p of rain) {
    sf += FAST_SHARE * p
    ss += (1 - FAST_SHARE) * p
    const qf = kFast * sf
    const qs = kSlow * ss
    sf -= qf
    ss -= qs
    q.push(qf + qs + 0.05)
  }
  return q
}

export function boxcox(q: number, lam = LAMBDA) {
  return (Math.max(q, 1e-6) ** lam - 1) / lam
}

function invBoxcox(z: number, lam = LAMBDA) {
  return Math.max(z * lam + 1, 1e-9) ** (1 / lam)
}

/**
 * "Observed" discharge: the true model plus errors that are autocorrelated (AR(1), φ = 0.8)
 * and grow with the flow (added in Box-Cox space), as discharge errors usually do.
 */
export const truthFlow = simulate(TRUTH.kFast, TRUTH.kSlow)
export const observed: number[] = (() => {
  const r = rng(11)
  let e = 0
  return truthFlow.map((q) => {
    e = 0.8 * e + 0.07 * gauss(r)
    return invBoxcox(boxcox(q) + e)
  })
})()

/** Sum of squared errors of the simulated discharge. */
export function sse(kFast: number, kSlow: number) {
  const q = simulate(kFast, kSlow)
  return q.reduce((s, v, t) => s + (observed[t]! - v) ** 2, 0)
}

// ---- parameters in log space, scaled to [0, 1] ----
const L0 = Math.log(K_MIN)
const L1 = Math.log(K_MAX)
export const toUnit = (k: number) => (Math.log(k) - L0) / (L1 - L0)
export const fromUnit = (u: number) => Math.exp(L0 + Math.min(1, Math.max(0, u)) * (L1 - L0))

/** The first points of the 2-D Sobol sequence (unscrambled), used as starting points. */
export const SOBOL_STARTS: [number, number][] = [
  [0.5, 0.5],
  [0.75, 0.25],
  [0.25, 0.75],
  [0.375, 0.375],
  [0.875, 0.875],
  [0.625, 0.125],
  [0.125, 0.625],
]

export type Trajectory = { points: [number, number][]; phi: number[] }

function residuals(u: [number, number]) {
  const q = simulate(fromUnit(u[0]), fromUnit(u[1]))
  return q.map((v, t) => observed[t]! - v)
}

function solve2(a: number[][], b: number[]): [number, number] | null {
  const det = a[0]![0]! * a[1]![1]! - a[0]![1]! * a[1]![0]!
  if (Math.abs(det) < 1e-300) return null
  return [
    (b[0]! * a[1]![1]! - a[0]![1]! * b[1]!) / det,
    (a[0]![0]! * b[1]! - b[0]! * a[1]![0]!) / det,
  ]
}

/** Gauss–Marquardt–Levenberg from `start` (unit space), as pestpp-glm does it. */
export function gml(start: [number, number], iterations = 14): Trajectory {
  let u: [number, number] = [...start]
  let r = residuals(u)
  let f = r.reduce((s, v) => s + v * v, 0)
  const points: [number, number][] = [u]
  const phi = [f]
  let mu = 1
  const h = 0.01
  for (let it = 0; it < iterations; it++) {
    const cols = [0, 1].map((j) => {
      const step = u[j]! + h <= 1 ? h : -h
      const v: [number, number] = [...u]
      v[j] = v[j]! + step
      return residuals(v).map((x, t) => (x - r[t]!) / step)
    })
    const a = [0, 1].map((i) =>
      [0, 1].map((j) => cols[i]!.reduce((s, x, t) => s + x * cols[j]![t]!, 0)),
    )
    const g = [0, 1].map((i) => cols[i]!.reduce((s, x, t) => s + x * r[t]!, 0))
    let accepted = false
    for (let tries = 0; tries < 8 && !accepted; tries++) {
      const lhs = a.map((row, i) =>
        row.map((v, j) => v + (i === j ? mu * Math.max(a[i]![i]!, 1e-12) : 0)),
      )
      const d = solve2(lhs, [-g[0]!, -g[1]!])
      if (!d) break
      const nu: [number, number] = [
        Math.min(1, Math.max(0, u[0] + d[0])),
        Math.min(1, Math.max(0, u[1] + d[1])),
      ]
      const nr = residuals(nu)
      const nf = nr.reduce((s, v) => s + v * v, 0)
      if (nf < f) {
        u = nu
        r = nr
        f = nf
        mu = Math.max(mu / 3, 1e-6)
        accepted = true
      } else {
        mu *= 4
      }
    }
    if (!accepted) break
    points.push(u)
    phi.push(f)
  }
  return { points, phi }
}

export const trajectories: Trajectory[] = SOBOL_STARTS.map((s) => gml(s))
export const bestIndex = trajectories.reduce(
  (b, t, i) => (t.phi.at(-1)! < trajectories[b]!.phi.at(-1)! ? i : b),
  0,
)

/** log10 of the objective on a grid over the unit square (for the shaded surface). */
export function surface(n = 36): { cells: number[][]; min: number; max: number } {
  const cells: number[][] = []
  let min = Infinity
  let max = -Infinity
  for (let i = 0; i < n; i++) {
    const row: number[] = []
    for (let j = 0; j < n; j++) {
      const v = Math.log10(sse(fromUnit((j + 0.5) / n), fromUnit((i + 0.5) / n)))
      row.push(v)
      min = Math.min(min, v)
      max = Math.max(max, v)
    }
    cells.push(row)
  }
  return { cells, min, max }
}

/** Residual diagnostics at the best fit: raw, Box-Cox and the ARIMA(1,0,0) disturbances. */
export function residualViews() {
  const best = trajectories[bestIndex]!.points.at(-1)!
  const sim = simulate(fromUnit(best[0]), fromUnit(best[1]))
  const raw = sim.map((s, t) => observed[t]! - s)
  const bc = sim.map((s, t) => boxcox(observed[t]!) - boxcox(s))
  // least-squares AR(1) coefficient of the Box-Cox residuals
  let num = 0
  let den = 0
  for (let t = 1; t < bc.length; t++) {
    num += bc[t]! * bc[t - 1]!
    den += bc[t - 1]! ** 2
  }
  const phi1 = num / den
  const eps = bc.slice(1).map((v, t) => v - phi1 * bc[t]!)
  return { sim, raw, bc, eps, phi1, dw: { raw: dw(raw), bc: dw(bc), eps: dw(eps) } }
}

/** Durbin–Watson statistic: about 2 for uncorrelated residuals, near 0 when autocorrelated. */
export function dw(r: number[]) {
  let num = 0
  for (let t = 1; t < r.length; t++) num += (r[t]! - r[t - 1]!) ** 2
  return num / r.reduce((s, v) => s + v * v, 0)
}
