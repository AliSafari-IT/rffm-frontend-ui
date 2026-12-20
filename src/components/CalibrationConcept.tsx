import { useEffect, useMemo, useRef, useState } from 'react'
import {
  K_MAX,
  K_MIN,
  SOBOL_STARTS,
  STEPS,
  bestIndex,
  fromUnit,
  observed,
  rain,
  residualViews,
  simulate,
  surface,
  trajectories,
} from './calibrationConceptModel'

/** One cycle of the animation, in seconds. */
const LOOP = 18
const T_STARTS = 1.5 // starting points appear
const T_ITER = 1.1 // seconds per GML iteration
const MAX_ITER = Math.max(...trajectories.map((t) => t.points.length - 1))
const T_DONE = T_STARTS + MAX_ITER * T_ITER

const GLOBAL = '#1f7a4d'
const LOCAL = '#b4540a'
const ACCENT = '#0b6e99'
const OBS = '#17212b'

const f1 = (n: number) => Math.round(n * 10) / 10

const phiEnd = trajectories.map((t) => t.phi.at(-1)!)
const phiBest = Math.min(...phiEnd)
const isGlobal = phiEnd.map((p) => p < phiBest * 1.5)
const localIndex = isGlobal.indexOf(false)

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () =>
      typeof window !== 'undefined' &&
      !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    if (!mq) return
    const on = () => setReduced(mq.matches)
    mq.addEventListener?.('change', on)
    return () => mq.removeEventListener?.('change', on)
  }, [])
  return reduced
}

export function CalibrationConcept() {
  const reduced = usePrefersReducedMotion()
  const [playing, setPlaying] = useState(!reduced)
  const [time, setTime] = useState(reduced ? T_DONE + 0.5 : 0)
  const [pinnedView, setPinnedView] = useState<number | null>(null)
  // a reader who turns reduced motion on while the page is open gets the still figure
  const [prevReduced, setPrevReduced] = useState(reduced)
  if (reduced !== prevReduced) {
    setPrevReduced(reduced)
    if (reduced) {
      setPlaying(false)
      setTime(T_DONE + 0.5)
    }
  }
  const last = useRef<number | null>(null)

  useEffect(() => {
    if (!playing) {
      last.current = null
      return
    }
    let raf = 0
    const tick = (now: number) => {
      if (last.current !== null) {
        const dt = (now - last.current) / 1000
        setTime((t) => (t + dt) % LOOP)
      }
      last.current = now
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing])

  const iter = time < T_STARTS ? 0 : Math.min(MAX_ITER, (time - T_STARTS) / T_ITER)
  const startsShown = Math.min(
    SOBOL_STARTS.length,
    Math.floor((time / T_STARTS) * SOBOL_STARTS.length) + 1,
  )
  const done = time >= T_DONE
  const view = pinnedView ?? Math.floor(time / (LOOP / 3)) % 3

  return (
    <figure className="calib" aria-labelledby="calib-caption">
      <div className="calib-grid">
        <SurfacePanel iter={iter} startsShown={startsShown} done={done} />
        <FitPanel iter={iter} done={done} />
        <PhiPanel iter={iter} />
        <ResidualPanel
          view={view}
          onPick={(v) => setPinnedView(v === pinnedView ? null : v)}
          pinned={pinnedView}
        />
        <ArchitecturePanel moving={playing} />
      </div>
      <figcaption id="calib-caption">
        <span>
          Concept, computed live in your browser: two recession constants of a two-reservoir model
          are calibrated by Gauss–Marquardt–Levenberg from seven Sobol starting points. Some runs
          end in a local minimum; the multi-start search keeps the best.
        </span>
        <button type="button" className="button small" onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Pause animation' : 'Play animation'}
        </button>
      </figcaption>
    </figure>
  )
}

// ---------------------------------------------------------------- panel 1: surface

const S = { x0: 64, y0: 40, size: 270 }
const ux = (u: number) => f1(S.x0 + u * S.size)
const uy = (u: number) => f1(S.y0 + (1 - u) * S.size)
const TICKS = [0.01, 0.03, 0.1, 0.3, 1]
const tickU = (k: number) => (Math.log(k) - Math.log(K_MIN)) / (Math.log(K_MAX) - Math.log(K_MIN))

function partial(points: [number, number][], iter: number): [number, number][] {
  const n = Math.floor(iter)
  const out = points.slice(0, Math.min(points.length, n + 1))
  if (n + 1 < points.length) {
    const a = points[n]!
    const b = points[n + 1]!
    const k = iter - n
    out.push([a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k])
  }
  return out
}

function SurfacePanel({
  iter,
  startsShown,
  done,
}: {
  iter: number
  startsShown: number
  done: boolean
}) {
  const grid = useMemo(() => surface(36), [])
  const n = grid.cells.length
  const cell = S.size / n
  const colour = (v: number) => {
    const k = (v - grid.min) / (grid.max - grid.min) // 0 = best fit
    const l = 26 + 66 * Math.sqrt(k)
    return `hsl(199 ${f1(70 - 40 * k)}% ${f1(l)}%)`
  }
  return (
    <svg
      className="calib-panel p-surface"
      viewBox="0 0 450 360"
      role="img"
      aria-label="Objective surface over the two parameters, with the GML search paths from seven Sobol starting points; three reach the global minimum and four stop in a local minimum"
    >
      <text x="16" y="24" className="c-title">
        1 · Objective surface and multi-start search
      </text>
      {grid.cells.map((row, i) =>
        row.map((v, j) => (
          <rect
            key={`${i}-${j}`}
            x={f1(S.x0 + j * cell)}
            y={f1(S.y0 + (n - 1 - i) * cell)}
            width={f1(cell + 0.4)}
            height={f1(cell + 0.4)}
            fill={colour(v)}
          />
        )),
      )}
      <rect x={S.x0} y={S.y0} width={S.size} height={S.size} fill="none" stroke="#9aa7b2" />
      {TICKS.map((k) => (
        <g key={k} className="c-tick">
          <text x={ux(tickU(k))} y={S.y0 + S.size + 16} textAnchor="middle">
            {k}
          </text>
          <text x={S.x0 - 6} y={uy(tickU(k)) + 4} textAnchor="end">
            {k}
          </text>
        </g>
      ))}
      <text x={S.x0 + S.size / 2} y={S.y0 + S.size + 34} textAnchor="middle" className="c-axis">
        k fast (1/h, log scale)
      </text>
      <text
        x={18}
        y={S.y0 + S.size / 2}
        textAnchor="middle"
        className="c-axis"
        transform={`rotate(-90 18 ${S.y0 + S.size / 2})`}
      >
        k slow (1/h)
      </text>
      {trajectories.map((t, i) => {
        if (i >= startsShown) return null
        const pts = partial(t.points, iter)
        const end = pts.at(-1)!
        const c = done ? (isGlobal[i] ? GLOBAL : LOCAL) : '#ffffff'
        return (
          <g key={i}>
            <polyline
              points={pts.map((p) => `${ux(p[0])},${uy(p[1])}`).join(' ')}
              fill="none"
              stroke={c}
              strokeWidth={i === bestIndex && done ? 3 : 2}
              strokeLinejoin="round"
              opacity={0.95}
            />
            <circle
              cx={ux(t.points[0]![0])}
              cy={uy(t.points[0]![1])}
              r={4}
              fill="#fff"
              stroke="#17212b"
              strokeWidth={1.2}
            />
            <circle
              cx={ux(end[0])}
              cy={uy(end[1])}
              r={done ? 5 : 3.2}
              fill={c}
              stroke="#17212b"
              strokeWidth={1}
            />
          </g>
        )
      })}
      <g className="c-legend" transform="translate(352 70)">
        <circle cx="6" cy="0" r="4" fill="#fff" stroke="#17212b" />
        <text x="16" y="4">
          Sobol start
        </text>
        <circle cx="6" cy="22" r="5" fill={GLOBAL} stroke="#17212b" />
        <text x="16" y="26">
          global
        </text>
        <text x="16" y="40">
          minimum
        </text>
        <circle cx="6" cy="60" r="5" fill={LOCAL} stroke="#17212b" />
        <text x="16" y="64">
          local
        </text>
        <text x="16" y="78">
          minimum
        </text>
        <rect x="0" y="100" width="12" height="60" fill="url(#calib-scale)" stroke="#9aa7b2" />
        <text x="16" y="108">
          high Φ
        </text>
        <text x="16" y="160">
          low Φ
        </text>
      </g>
      <defs>
        <linearGradient id="calib-scale" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stopColor="hsl(199 30% 92%)" />
          <stop offset="1" stopColor="hsl(199 70% 26%)" />
        </linearGradient>
      </defs>
    </svg>
  )
}

// ------------------------------------------------------------- panel 2: hydrograph fit

const H = { x0: 48, x1: 404, y0: 70, y1: 300 }
const qMax = Math.max(...observed) * 1.1
const rMax = Math.max(...rain)
const hx = (t: number) => f1(H.x0 + (t / (STEPS - 1)) * (H.x1 - H.x0))
const hy = (q: number) => f1(H.y1 - (q / qMax) * (H.y1 - H.y0))

function simAt(index: number, iter: number) {
  const pts = partial(trajectories[index]!.points, iter)
  const u = pts.at(-1)!
  return simulate(fromUnit(u[0]), fromUnit(u[1]))
}

function FitPanel({ iter, done }: { iter: number; done: boolean }) {
  const best = simAt(bestIndex, iter)
  const local = localIndex >= 0 ? simAt(localIndex, MAX_ITER) : null
  const line = (q: number[]) => q.map((v, t) => `${hx(t)},${hy(v)}`).join(' ')
  return (
    <svg
      className="calib-panel p-fit"
      viewBox="0 0 420 380"
      role="img"
      aria-label="Observed and simulated discharge: the simulation of the best search path approaches the observations iteration by iteration; the local minimum fits worse"
    >
      <text x="16" y="24" className="c-title">
        2 · Simulated against observed discharge
      </text>
      {rain.map((p, t) =>
        p > 0 ? (
          <rect
            key={t}
            x={hx(t) - 2}
            y={42}
            width={4}
            height={f1((p / rMax) * 26)}
            fill="#7fb3d5"
          />
        ) : null,
      )}
      <text x={H.x1} y={40} textAnchor="end" className="c-tick">
        rain
      </text>
      <line x1={H.x0} x2={H.x1} y1={H.y1} y2={H.y1} stroke="#9aa7b2" />
      <line x1={H.x0} x2={H.x0} y1={H.y0} y2={H.y1} stroke="#9aa7b2" />
      <text x={H.x0 + (H.x1 - H.x0) / 2} y={H.y1 + 22} textAnchor="middle" className="c-axis">
        time (h)
      </text>
      <text
        x={14}
        y={(H.y0 + H.y1) / 2}
        textAnchor="middle"
        className="c-axis"
        transform={`rotate(-90 14 ${(H.y0 + H.y1) / 2})`}
      >
        discharge
      </text>
      {observed.map((q, t) => (
        <circle key={t} cx={hx(t)} cy={hy(q)} r={2.2} fill={OBS} />
      ))}
      {done && local ? (
        <polyline
          points={line(local)}
          fill="none"
          stroke={LOCAL}
          strokeWidth={2}
          strokeDasharray="5 4"
        />
      ) : null}
      <polyline points={line(best)} fill="none" stroke={done ? GLOBAL : ACCENT} strokeWidth={2.4} />
      <g className="c-legend" transform="translate(48 352)">
        <circle cx="6" cy="0" r="2.5" fill={OBS} />
        <text x="16" y="4">
          observed
        </text>
        <line x1="84" x2="96" y1="0" y2="0" stroke={done ? GLOBAL : ACCENT} strokeWidth="2.4" />
        <text x="100" y="4">
          best path, iteration {Math.floor(iter)}
        </text>
        {done ? (
          <>
            <line
              x1="250"
              x2="262"
              y1="0"
              y2="0"
              stroke={LOCAL}
              strokeWidth="2"
              strokeDasharray="5 4"
            />
            <text x="266" y="4">
              local minimum
            </text>
          </>
        ) : null}
      </g>
    </svg>
  )
}

// --------------------------------------------------------- panel 3: objective per iteration

const P = { x0: 56, x1: 404, y0: 50, y1: 300 }
const allPhi = trajectories.flatMap((t) => t.phi)
const lpMin = Math.log10(Math.min(...allPhi)) - 0.1
const lpMax = Math.log10(Math.max(...allPhi)) + 0.1
const px = (i: number) => f1(P.x0 + (i / MAX_ITER) * (P.x1 - P.x0))
const py = (phi: number) => f1(P.y1 - ((Math.log10(phi) - lpMin) / (lpMax - lpMin)) * (P.y1 - P.y0))

function PhiPanel({ iter }: { iter: number }) {
  return (
    <svg
      className="calib-panel p-phi"
      viewBox="0 0 420 340"
      role="img"
      aria-label="Objective function against GML iteration for the seven starts: each run improves fast, then levels off at the local or the global minimum"
    >
      <text x="16" y="24" className="c-title">
        3 · Objective Φ per GML iteration
      </text>
      <line x1={P.x0} x2={P.x1} y1={P.y1} y2={P.y1} stroke="#9aa7b2" />
      <line x1={P.x0} x2={P.x0} y1={P.y0} y2={P.y1} stroke="#9aa7b2" />
      {[1, 10, 100].map((v) =>
        Math.log10(v) >= lpMin && Math.log10(v) <= lpMax ? (
          <g key={v} className="c-tick">
            <line x1={P.x0} x2={P.x1} y1={py(v)} y2={py(v)} stroke="#e5eaee" />
            <text x={P.x0 - 6} y={py(v) + 4} textAnchor="end">
              {v}
            </text>
          </g>
        ) : null,
      )}
      {Array.from({ length: MAX_ITER + 1 }, (_, i) => (
        <text key={i} x={px(i)} y={P.y1 + 16} textAnchor="middle" className="c-tick">
          {i}
        </text>
      ))}
      <text x={(P.x0 + P.x1) / 2} y={P.y1 + 34} textAnchor="middle" className="c-axis">
        iteration
      </text>
      <text
        x={16}
        y={(P.y0 + P.y1) / 2}
        textAnchor="middle"
        className="c-axis"
        transform={`rotate(-90 16 ${(P.y0 + P.y1) / 2})`}
      >
        Φ (log scale)
      </text>
      {trajectories.map((t, k) => {
        const n = Math.min(t.phi.length - 1, Math.floor(iter))
        const pts = t.phi.slice(0, n + 1).map((v, i) => `${px(i)},${py(v)}`)
        if (n + 1 < t.phi.length && iter > n) {
          const a = t.phi[n]!
          const b = t.phi[n + 1]!
          const fr = iter - n
          pts.push(
            `${f1(Number(px(n)) + fr * (Number(px(n + 1)) - Number(px(n))))},${py(a * (b / a) ** fr)}`,
          )
        }
        return (
          <polyline
            key={k}
            points={pts.join(' ')}
            fill="none"
            stroke={isGlobal[k] ? GLOBAL : LOCAL}
            strokeWidth={k === bestIndex ? 2.6 : 1.6}
            opacity={0.9}
          />
        )
      })}
    </svg>
  )
}

// ------------------------------------------------------------------ panel 4: residuals

const VIEWS = ['Raw residuals', 'Box-Cox', 'ARIMA disturbances'] as const

function ResidualPanel({
  view,
  onPick,
  pinned,
}: {
  view: number
  onPick: (v: number) => void
  pinned: number | null
}) {
  const r = useMemo(() => residualViews(), [])
  const series = [r.raw, r.bc, r.eps][view]!
  const flows = view === 2 ? r.sim.slice(1) : r.sim
  const dwv = [r.dw.raw, r.dw.bc, r.dw.eps][view]!
  const amp = Math.max(...series.map(Math.abs)) * 1.1
  // left: residual against simulated flow; right: residuals in time
  const L = { x0: 40, x1: 190, y0: 86, y1: 296 }
  const T = { x0: 222, x1: 404, y0: 86, y1: 296 }
  const sMax = Math.max(...r.sim)
  const ry = (v: number, box: typeof L) =>
    f1((box.y0 + box.y1) / 2 - (v / amp) * ((box.y1 - box.y0) / 2))
  const note = [
    'Spread grows with the flow; neighbours follow each other.',
    'Box-Cox (λ = 0.3): spread no longer grows with the flow.',
    `ARIMA(1,0,0), φ = ${r.phi1.toFixed(2)}: only white noise is left.`,
  ][view]
  return (
    <svg
      className="calib-panel p-resid"
      viewBox="0 0 420 360"
      role="group"
      aria-label="Residuals: transform, then whiten"
    >
      <text x="16" y="24" className="c-title">
        4 · Residuals: transform, then whiten
      </text>
      {VIEWS.map((v, i) => (
        <g
          key={v}
          className={`c-tab${i === view ? ' on' : ''}`}
          transform={`translate(${16 + i * 132} 36)`}
          onClick={() => onPick(i)}
          role="button"
          aria-pressed={pinned === i}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault()
              onPick(i)
            }
          }}
        >
          <rect width="126" height="24" rx="12" />
          <text x="63" y="16" textAnchor="middle">
            {v}
          </text>
        </g>
      ))}
      <g
        role="img"
        aria-label={`${VIEWS[view]} at the best fit, against flow and in time. Durbin–Watson ${dwv.toFixed(2)}. ${note}`}
      >
        <line x1={L.x0} x2={L.x1} y1={(L.y0 + L.y1) / 2} y2={(L.y0 + L.y1) / 2} stroke="#9aa7b2" />
        <line x1={T.x0} x2={T.x1} y1={(T.y0 + T.y1) / 2} y2={(T.y0 + T.y1) / 2} stroke="#9aa7b2" />
        {series.map((v, t) => (
          <circle
            key={`s${t}`}
            cx={f1(L.x0 + (flows[t]! / sMax) * (L.x1 - L.x0))}
            cy={ry(v, L)}
            r={2.4}
            fill={ACCENT}
            opacity={0.75}
          />
        ))}
        <polyline
          points={series
            .map((v, t) => `${f1(T.x0 + (t / (series.length - 1)) * (T.x1 - T.x0))},${ry(v, T)}`)
            .join(' ')}
          fill="none"
          stroke={ACCENT}
          strokeWidth={1.5}
        />
        <text x={(L.x0 + L.x1) / 2} y={L.y1 + 18} textAnchor="middle" className="c-axis">
          against simulated flow
        </text>
        <text x={(T.x0 + T.x1) / 2} y={T.y1 + 18} textAnchor="middle" className="c-axis">
          in time
        </text>
        <text x="16" y={L.y1 + 38} className="c-note">
          {note}
        </text>
        <text x="16" y={L.y1 + 54} className="c-note">
          Durbin–Watson {dwv.toFixed(2)} (2 means uncorrelated)
        </text>
      </g>
    </svg>
  )
}

// --------------------------------------------------------------- panel 5: architecture

function ArchitecturePanel({ moving }: { moving: boolean }) {
  const box = (x: number, y: number, w: number, title: string, sub: string, tone = '') => (
    <g className={`c-box ${tone}`}>
      <rect x={x} y={y} width={w} height={52} rx={8} />
      <text x={x + w / 2} y={y + 22} textAnchor="middle" className="c-box-title">
        {title}
      </text>
      <text x={x + w / 2} y={y + 40} textAnchor="middle" className="c-box-sub">
        {sub}
      </text>
    </g>
  )
  const paths = {
    a: 'M 176 86 L 206 86',
    b: 'M 390 86 L 420 86',
    c: 'M 500 112 L 500 150',
    d: 'M 440 202 L 340 240',
    e: 'M 500 202 L 500 240',
    f: 'M 560 202 L 660 240',
  }
  const narrowPaths = {
    a: 'M 180 98 L 180 128',
    b: 'M 180 180 L 180 210',
    c: 'M 180 262 L 180 292',
    d: 'M 140 344 L 62 380',
    e: 'M 180 344 L 180 380',
    f: 'M 220 344 L 298 380',
  }
  return (
    <>
      <svg
        className="calib-panel p-arch arch-wide"
        viewBox="0 0 840 330"
        role="img"
        aria-label="Calibration workflow: pyEMU writes the PEST++ problem; Sobol or Latin hypercube starting points from scipy.stats.qmc start several pestpp-glm runs; PANTHER sends the model runs to workers that each run RFFM; pestpp-ies is the ensemble option"
      >
        <text x="16" y="24" className="c-title">
          5 · How a calibration runs: PEST++ through pyEMU
        </text>
        {box(16, 60, 160, 'pyEMU (Python)', 'writes the PEST++ problem')}
        {box(206, 60, 184, 'Starting points', 'Sobol / LHS · scipy.stats.qmc')}
        {box(420, 60, 160, 'pestpp-glm', 'one GML run per start', 'strong')}
        {box(420, 150, 160, 'PANTHER', 'run manager · TCP/IP')}
        {box(260, 240, 160, 'Worker 1', 'RFFM forward run')}
        {box(440, 240, 120, 'Worker 2', 'RFFM run')}
        {box(580, 240, 160, 'Worker N', 'workstation or cloud')}
        {box(632, 60, 192, 'pestpp-ies', 'ensembles: many parameters', 'alt')}
        <text x="728" y="128" textAnchor="middle" className="c-box-sub">
          and posterior uncertainty
        </text>
        <path d="M 580 86 L 632 86" className="c-link dashed" />
        {Object.values(paths).map((d) => (
          <path key={d} d={d} className="c-link" markerEnd="url(#calib-arrow)" />
        ))}
        {moving
          ? Object.values(paths).map((d, i) => (
              <circle key={`m${i}`} r="4" className="c-packet">
                <animateMotion
                  dur="1.6s"
                  begin={`${(i * 0.27).toFixed(2)}s`}
                  repeatCount="indefinite"
                  path={d}
                />
              </circle>
            ))
          : null}
        <text x="16" y="318" className="c-note">
          Each start is an independent GML trajectory; the lowest Φ wins. Jacobian columns and
          lambda tests run in parallel on the workers.
        </text>
        <defs>
          <marker
            id="calib-arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7a87" />
          </marker>
        </defs>
      </svg>
      <svg
        className="calib-panel p-arch arch-narrow"
        viewBox="0 0 360 600"
        role="img"
        aria-label="Calibration workflow: pyEMU writes the PEST++ problem; Sobol or Latin hypercube starting points start several pestpp-glm runs; PANTHER sends the model runs to workers; pestpp-ies is the ensemble option"
      >
        <text x="16" y="26" className="c-title">
          5 · How a calibration runs
        </text>
        {box(60, 46, 240, 'pyEMU (Python)', 'writes the PEST++ problem')}
        {box(60, 128, 240, 'Starting points', 'Sobol / LHS · scipy.stats.qmc')}
        {box(60, 210, 240, 'pestpp-glm', 'one GML run per start', 'strong')}
        {box(60, 292, 240, 'PANTHER', 'run manager · TCP/IP')}
        {box(8, 380, 108, 'Worker 1', 'RFFM run')}
        {box(126, 380, 108, 'Worker 2', 'RFFM run')}
        {box(244, 380, 108, 'Worker N', 'cluster, cloud')}
        {box(30, 480, 300, 'pestpp-ies', 'ensembles: many parameters, uncertainty', 'alt')}
        {Object.values(narrowPaths).map((d) => (
          <path key={d} d={d} className="c-link" markerEnd="url(#calib-arrow-n)" />
        ))}
        <path d="M 180 470 L 180 446" className="c-link dashed" />
        <text x="190" y="462" className="c-box-sub">
          alternative to glm
        </text>
        {moving
          ? Object.values(narrowPaths).map((d, i) => (
              <circle key={`n${i}`} r="4" className="c-packet">
                <animateMotion
                  dur="1.6s"
                  begin={`${(i * 0.27).toFixed(2)}s`}
                  repeatCount="indefinite"
                  path={d}
                />
              </circle>
            ))
          : null}
        <text x="16" y="572" className="c-note">
          Each start is an independent GML run;
        </text>
        <text x="16" y="588" className="c-note">
          the lowest Φ wins.
        </text>
        <defs>
          <marker
            id="calib-arrow-n"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto-start-reverse"
          >
            <path d="M 0 0 L 10 5 L 0 10 z" fill="#6b7a87" />
          </marker>
        </defs>
      </svg>
    </>
  )
}
