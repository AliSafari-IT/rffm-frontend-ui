import { useId, useState, type CSSProperties, type ReactNode } from 'react'
import {
  GRID,
  buildCatchment,
  flowPath,
  stormHydrograph,
  unitResponse,
  type LandUse,
} from './wetspaConceptModel'

/** One storm cycle of the animation, in seconds. */
const LOOP = 14

// ---- catchment projection (panel 2) ----
const HW = 15
const HH = 7.5
const OX = 464
const OY = 168
const RELIEF = 92

const catchment = buildCatchment()
const ZK = RELIEF / catchment.zMax
const BASE_Z = -16 / ZK
const GW_Z = -9 / ZK

const LAND: Record<LandUse, { rgb: [number, number, number]; label: string }> = {
  forest: { rgb: [58, 118, 56], label: 'Forest' },
  grass: { rgb: [141, 178, 88], label: 'Grassland' },
  crop: { rgb: [205, 182, 92], label: 'Cropland' },
  urban: { rgb: [150, 156, 162], label: 'Urban / impervious' },
}

const f1 = (n: number) => Math.round(n * 10) / 10

function iso(i: number, j: number, z: number): [number, number] {
  return [f1(OX + (i - j) * HW), f1(OY + (i + j) * HH - z * ZK)]
}

function pts(list: [number, number][]) {
  return list.map((p) => p.join(',')).join(' ')
}

function shade([r, g, b]: [number, number, number], k: number) {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v * k)))
  return `rgb(${c(r)},${c(g)},${c(b)})`
}

const zAt = (i: number, j: number) =>
  catchment.cells[Math.max(0, Math.min(GRID - 1, i)) * GRID + Math.max(0, Math.min(GRID - 1, j))]!.z

const CHANNEL_MIN = 7
const outletCell = catchment.cells[catchment.outlet]!

// The source cell shown in panel 3: a hillslope cell far up the catchment.
const sourceIndex = catchment.cells
  .filter((c) => c.acc === 1 && c.i <= 4 && c.j >= 3 && c.j <= 12)
  .map((c) => ({ c, len: flowPath(catchment, c.i * GRID + c.j).length }))
  .sort((a, b) => b.len - a.len)[0]!
const sourceCell = sourceIndex.c
const sourcePath = flowPath(catchment, sourceCell.i * GRID + sourceCell.j)

// An inner gauge on the main stem, roughly halfway down.
const innerGauge = flowPath(catchment, sourceCell.i * GRID + sourceCell.j)
  .map((c) => catchment.cells[c]!)
  .filter((c) => c.acc >= CHANNEL_MIN)
  .sort(
    (a, b) => Math.abs(a.acc - outletCell.acc * 0.4) - Math.abs(b.acc - outletCell.acc * 0.4),
  )[0]!

/** Height at a grid corner: the mean of the cells that meet there, so the surface is smooth. */
function cornerZ(ci: number, cj: number) {
  let sum = 0
  let n = 0
  for (const i of [ci - 1, ci]) {
    for (const j of [cj - 1, cj]) {
      if (i >= 0 && i < GRID && j >= 0 && j < GRID) {
        sum += catchment.cells[i * GRID + j]!.z
        n++
      }
    }
  }
  return sum / n
}
const centreZ = (i: number, j: number) =>
  (cornerZ(i, j) + cornerZ(i + 1, j) + cornerZ(i, j + 1) + cornerZ(i + 1, j + 1)) / 4

const centre = (i: number, j: number, lift = 0.6 / ZK) =>
  iso(i + 0.5, j + 0.5, centreZ(i, j) + lift)

const drawOrder = catchment.cells.slice().sort((a, b) => a.i + a.j - (b.i + b.j) || a.i - b.i)

// ---- hydrograph (panel 4) ----
const storm = stormHydrograph()
const HOURS = storm.rain.length
const PX0 = 272
const PX1 = 930
const PY0 = 560
const PY1 = 722
const qTotal = storm.rain.map(
  (_, t) => storm.surface[t]! + storm.interflow[t]! + storm.baseflow[t]!,
)
const qMax = Math.max(...qTotal)
const rMax = Math.max(...storm.rain)
const qy = (q: number) => f1(PY1 - (q / qMax) * 112)

const zeros = storm.rain.map(() => 0)
const lvlBase = storm.baseflow
const lvlInter = storm.baseflow.map((q, t) => q + storm.interflow[t]!)
const lvlAll = qTotal

// ---- IUH inset ----
const IX0 = 968
const IX1 = 1168
const IY0 = 586
const IY1 = 712
function iuhPath(t0: number, sigma: number, peak: number) {
  const out: string[] = []
  for (let k = 0; k <= 60; k++) {
    const t = (k / 60) * 24
    const u = unitResponse(t, t0, sigma)
    out.push(`${f1(IX0 + (t / 24) * (IX1 - IX0))},${f1(IY1 - (u / peak) * (IY1 - IY0 - 8))}`)
  }
  return out.join(' ')
}
const iuhPeak = unitResponse(2.6, 3, 1.2) * 1.02

// ---- rain streaks ----
function streaks(count: number, x0: number, x1: number, seed: number) {
  return Array.from({ length: count }, (_, k) => {
    const s = Math.sin((k + 1) * 91.7 + seed) * 1000
    const r = s - Math.floor(s)
    return {
      x: f1(x0 + ((k + r) / count) * (x1 - x0)),
      d: f1(r * 0.55),
      len: 18 + Math.round(r * 16),
    }
  })
}
const stormRain = streaks(26, -78, 78, 3)
const cellRain = streaks(30, 762, 1070, 7)

const STYLE = `
.wc { --loop: ${LOOP}s; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
.wc .t-title { font-size: 15px; font-weight: 700; fill: #17212b; }
.wc .t-label { font-size: 12.5px; fill: #17212b; }
.wc .t-sym { font-size: 13px; font-weight: 700; }
.wc .t-small { font-size: 11px; fill: #5a6875; }
.wc .t-eq { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 10.5px; }
.wc .t-light { fill: #fff; }
.wc .halo { paint-order: stroke; stroke: #f6fafc; stroke-width: 4px; stroke-linejoin: round; }
.wc .panel { fill: #fff; stroke: #dde3e8; }
.wc .badge { fill: #0b6e99; }
.wc .badge-n { font-size: 12px; font-weight: 700; fill: #fff; }
@keyframes wc-dash { to { stroke-dashoffset: -20; } }
.wc .flow { stroke-dasharray: 6 4; animation: wc-dash 1.2s linear infinite; }
.wc .fall { stroke-dasharray: 9 11; animation: wc-dash 0.5s linear infinite; }
.wc .trace { stroke-dasharray: 3 7; animation: wc-dash 0.9s linear infinite; }
.wc .seep { stroke-dasharray: 4 6; animation: wc-dash 1.6s linear infinite; }
@keyframes wc-storm {
  0% { transform: translate(-150px, -75px); opacity: 0; }
  6% { opacity: 1; }
  40% { opacity: 1; }
  48%, 100% { transform: translate(140px, 70px); opacity: 0; }
}
.wc .storm { animation: wc-storm var(--loop) linear infinite; }
@keyframes wc-wet { 0%, 4% { opacity: 0; } 9%, 42% { opacity: 1; } 49%, 100% { opacity: 0; } }
@keyframes wc-dry { 0%, 3% { opacity: 1; } 9%, 44% { opacity: 0; } 54%, 100% { opacity: 1; } }
.wc .wet { animation: wc-wet var(--loop) linear infinite; }
.wc .dry { animation: wc-dry var(--loop) linear infinite; }
@keyframes wc-wave { 0%, 14% { opacity: 0; } 42% { opacity: 0.9; } 80%, 100% { opacity: 0; } }
.wc .wave { opacity: 0; animation: wc-wave var(--loop) ease-in-out infinite; }
@keyframes wc-quick { 0%, 9% { opacity: 0.12; } 18%, 44% { opacity: 1; } 58%, 100% { opacity: 0.12; } }
@keyframes wc-slow { 0%, 16% { opacity: 0.2; } 34%, 66% { opacity: 1; } 86%, 100% { opacity: 0.2; } }
.wc .quick { animation: wc-quick var(--loop) linear infinite; }
.wc .slow { animation: wc-slow var(--loop) linear infinite; }
@keyframes wc-moist { 0% { transform: scaleY(0.42); } 46% { transform: scaleY(0.96); } 100% { transform: scaleY(0.42); } }
.wc .moist { transform-box: fill-box; transform-origin: 50% 100%; transform: scaleY(0.7); animation: wc-moist var(--loop) ease-in-out infinite; }
@keyframes wc-puddle { 0%, 8% { transform: scaleX(0.15); } 34% { transform: scaleX(1); } 62%, 100% { transform: scaleX(0.15); } }
.wc .puddle { transform-box: fill-box; transform-origin: 50% 50%; animation: wc-puddle var(--loop) ease-in-out infinite; }
@keyframes wc-gw { 0% { transform: translateY(8px); } 62% { transform: translateY(-9px); } 100% { transform: translateY(8px); } }
.wc .gw { animation: wc-gw var(--loop) ease-in-out infinite; }
@keyframes wc-river { 0% { transform: scaleY(0.32); } 48% { transform: scaleY(1); } 100% { transform: scaleY(0.32); } }
.wc .river { transform-box: fill-box; transform-origin: 50% 100%; transform: scaleY(0.6); animation: wc-river var(--loop) ease-in-out infinite; }
@keyframes wc-reveal { from { transform: scaleX(0); } to { transform: scaleX(1); } }
.wc .reveal { transform-box: fill-box; transform-origin: 0 50%; animation: wc-reveal var(--loop) linear infinite; }
@keyframes wc-cursor { from { transform: translateX(0); } to { transform: translateX(var(--dx)); } }
.wc .cursor { animation: wc-cursor var(--loop) linear infinite; }
@keyframes wc-rise { 0% { transform: translateY(8px); opacity: 0; } 35% { opacity: 1; } 100% { transform: translateY(-22px); opacity: 0; } }
.wc .rise { animation: wc-rise 2.6s ease-out infinite; }
@keyframes wc-float { 0%, 100% { transform: translateY(0); } 50% { transform: translateY(-4px); } }
.wc .float { animation: wc-float 5s ease-in-out infinite; }
@keyframes wc-pulse { 0%, 100% { opacity: 0.25; } 50% { opacity: 1; } }
.wc .pulse { animation: wc-pulse 1.8s ease-in-out infinite; }
.paused .wc, .paused .wc * { animation-play-state: paused !important; }
@media (prefers-reduced-motion: reduce) {
  .wc, .wc * { animation: none !important; }
  .wc .cursor { display: none; }
}
`

function Badge({ x, y, n, title }: { x: number; y: number; n: number; title: string }) {
  return (
    <g>
      <circle className="badge" cx={x + 10} cy={y - 5} r={10} />
      <text className="badge-n" x={x + 10} y={y - 1} textAnchor="middle">
        {n}
      </text>
      <text className="t-title" x={x + 27} y={y}>
        {title}
      </text>
    </g>
  )
}

function Arrow({ id, color }: { id: string; color: string }) {
  return (
    <marker
      id={id}
      viewBox="0 0 10 10"
      refX="8"
      refY="5"
      markerWidth="6"
      markerHeight="6"
      orient="auto-start-reverse"
    >
      <path d="M0,0 L10,5 L0,10 z" fill={color} />
    </marker>
  )
}

/** The four GIS input layers as a stacked, exploded set of plates (panel 1). */
function InputLayers({ layout }: { layout: 'column' | 'grid' }) {
  const step = 2
  const plates: { label: string; colour: (i: number, j: number) => string }[] = [
    {
      label: 'Rainfall (radar)',
      colour: (i, j) => {
        const d = Math.hypot(i - 5, j - 6) / 9
        const v = Math.max(0, 1 - d)
        return `rgba(30,110,190,${f1(0.15 + 0.8 * v)})`
      },
    },
    {
      label: 'Land use',
      colour: (i, j) => shade(LAND[catchment.cells[i * GRID + j]!.landUse].rgb, 1),
    },
    {
      label: 'Soil texture',
      colour: (i, j) => {
        const k = Math.floor(((Math.sin(i * 0.6) + Math.cos(j * 0.45) + 2) / 4) * 3)
        return ['#c9a57a', '#a77d55', '#7f5b3d'][Math.min(2, k)]!
      },
    },
    {
      label: 'Elevation (DEM)',
      colour: (i, j) => {
        const v = zAt(i, j) / catchment.zMax
        return shade([96, 140, 90], 0.8 + v * 0.9)
      },
    },
  ]
  const n = GRID / step
  const hw = 9
  const hh = 4.5
  return (
    <g>
      {plates.map((p, k) => {
        const cx = layout === 'column' ? 102 : 100 + (k % 2) * 190
        const cy = layout === 'column' ? 104 + k * 98 : 92 + Math.floor(k / 2) * 124
        const cells = []
        for (let i = 0; i < n; i++) {
          for (let j = 0; j < n; j++) {
            const x = cx + (i - j) * hw
            const y = cy - n * hh + (i + j) * hh
            cells.push(
              <polygon
                key={`${i}-${j}`}
                points={pts([
                  [x, y],
                  [x + hw, y + hh],
                  [x, y + 2 * hh],
                  [x - hw, y + hh],
                ])}
                fill={p.colour(i * step, j * step)}
              />,
            )
          }
        }
        return (
          <g key={p.label} className="float" style={{ animationDelay: `${-k * 1.1}s` }}>
            <polygon
              points={pts([
                [cx, cy - n * hh + 5],
                [cx + n * hw, cy + 5],
                [cx, cy + n * hh + 5],
                [cx - n * hw, cy + 5],
              ])}
              fill="#17212b"
              opacity={0.12}
            />
            {cells}
            <polygon
              points={pts([
                [cx, cy - n * hh],
                [cx + n * hw, cy],
                [cx, cy + n * hh],
                [cx - n * hw, cy],
              ])}
              fill="none"
              stroke="#fff"
              strokeWidth={1}
            />
            <text className="t-label" x={cx} y={cy + n * hh + 20} textAnchor="middle">
              {p.label}
            </text>
          </g>
        )
      })}
    </g>
  )
}

function Catchment({ ids }: { ids: Record<string, string> }) {
  const faces = drawOrder.map((c) => {
    const { i, j } = c
    const base = LAND[c.landUse].rgb
    const z1 = cornerZ(i, j)
    const z2 = cornerZ(i + 1, j)
    const z3 = cornerZ(i + 1, j + 1)
    const z4 = cornerZ(i, j + 1)
    const dzdi = (z2 + z3 - z1 - z4) / 2
    const dzdj = (z3 + z4 - z1 - z2) / 2
    const light = Math.max(0.7, Math.min(1.25, 1 + 0.07 * (dzdi * 0.9 - dzdj * 0.55) * ZK))
    const tint = 0.92 + 0.14 * (centreZ(i, j) / catchment.zMax)
    const top = shade(base, light * tint)
    const t1 = iso(i, j, z1)
    const t2 = iso(i + 1, j, z2)
    const t3 = iso(i + 1, j + 1, z3)
    const t4 = iso(i, j + 1, z4)
    const parts = []
    // Cut faces along the two front edges: soil over groundwater.
    if (i === GRID - 1) {
      parts.push(
        <polygon
          key="ri"
          points={pts([t2, t3, iso(i + 1, j + 1, GW_Z), iso(i + 1, j, GW_Z)])}
          fill="#77583d"
          stroke="#77583d"
          strokeWidth={0.6}
        />,
        <polygon
          key="rg"
          points={pts([
            iso(i + 1, j, GW_Z),
            iso(i + 1, j + 1, GW_Z),
            iso(i + 1, j + 1, BASE_Z),
            iso(i + 1, j, BASE_Z),
          ])}
          fill="#4f7c9c"
          stroke="#4f7c9c"
          strokeWidth={0.6}
        />,
      )
    }
    if (j === GRID - 1) {
      parts.push(
        <polygon
          key="lj"
          points={pts([t4, t3, iso(i + 1, j + 1, GW_Z), iso(i, j + 1, GW_Z)])}
          fill="#94704d"
          stroke="#94704d"
          strokeWidth={0.6}
        />,
        <polygon
          key="lg"
          points={pts([
            iso(i, j + 1, GW_Z),
            iso(i + 1, j + 1, GW_Z),
            iso(i + 1, j + 1, BASE_Z),
            iso(i, j + 1, BASE_Z),
          ])}
          fill="#5f8cab"
          stroke="#5f8cab"
          strokeWidth={0.6}
        />,
      )
    }
    parts.push(
      <polygon
        key="top"
        points={pts([t1, t2, t3, t4])}
        fill={top}
        stroke={top}
        strokeWidth={0.6}
        strokeLinejoin="round"
      />,
      <polygon
        key="grid"
        points={pts([t1, t2, t3, t4])}
        fill="none"
        stroke="rgba(255,255,255,0.22)"
        strokeWidth={0.5}
      />,
    )
    const z = centreZ(i, j)
    if (c.landUse === 'forest') {
      const [cx, cy] = iso(i + 0.5, j + 0.5, z)
      parts.push(
        <g key="tree">
          <circle cx={cx - 3} cy={cy - 3} r={3.2} fill={shade(base, 0.7)} />
          <circle cx={cx + 3} cy={cy - 1.5} r={2.8} fill={shade(base, 0.82)} />
        </g>,
      )
    } else if (c.landUse === 'urban') {
      const [cx, cy] = iso(i + 0.5, j + 0.5, z)
      parts.push(
        <g key="house">
          <rect x={cx - 4} y={cy - 7} width={8} height={6} fill="#e4e1dc" />
          <path
            d={`M${cx - 5},${cy - 7} L${cx},${cy - 11} L${cx + 5},${cy - 7} z`}
            fill="#a4573e"
          />
        </g>,
      )
    }
    return <g key={`${i}-${j}`}>{parts}</g>
  })

  const channels = catchment.cells
    .filter((c) => c.acc >= CHANNEL_MIN && c.down >= 0)
    .map((c) => {
      const d = catchment.cells[c.down]!
      const [x1, y1] = centre(c.i, c.j)
      const [x2, y2] = centre(d.i, d.j)
      return { key: `${c.i}-${c.j}`, x1, y1, x2, y2, w: f1(1.4 + 0.42 * Math.sqrt(c.acc)) }
    })

  const pathPoints = sourcePath.map((k) => {
    const c = catchment.cells[k]!
    return centre(c.i, c.j, 0.5 / ZK)
  })
  const src = sourceCell
  const srcTop = [
    iso(src.i, src.j, cornerZ(src.i, src.j)),
    iso(src.i + 1, src.j, cornerZ(src.i + 1, src.j)),
    iso(src.i + 1, src.j + 1, cornerZ(src.i + 1, src.j + 1)),
    iso(src.i, src.j + 1, cornerZ(src.i, src.j + 1)),
  ]
  const [outX, outY] = centre(outletCell.i, outletCell.j)
  const [gX, gY] = centre(innerGauge.i, innerGauge.j)
  const groundY = iso(GRID / 2, GRID / 2, catchment.zMax * 0.42)[1]

  return (
    <g>
      {faces}
      <g fill="none" strokeLinecap="round">
        {channels.map((s) => (
          <line
            key={`b${s.key}`}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke="#1b5f8c"
            strokeWidth={s.w + 1.4}
          />
        ))}
        {channels.map((s) => (
          <line
            key={`w${s.key}`}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke="#8fd3f4"
            strokeWidth={s.w * 2.2}
            className="wave"
          />
        ))}
        {channels.map((s) => (
          <line
            key={`f${s.key}`}
            x1={s.x1}
            y1={s.y1}
            x2={s.x2}
            y2={s.y2}
            stroke="#3fa3dc"
            strokeWidth={s.w}
            className="flow"
          />
        ))}
      </g>

      {/* Flow path from the highlighted cell to the outlet */}
      <polyline
        points={pts(pathPoints)}
        fill="none"
        stroke="#e8590c"
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="trace"
      />
      <polygon
        points={pts(srcTop)}
        fill="#ffd8a8"
        stroke="#e8590c"
        strokeWidth={1.6}
        className="pulse"
      />

      {/* Gauges */}
      <g>
        <path d={`M${gX},${gY - 3} l-5,-9 h10 z`} fill="#17212b" />
        <text
          className="t-small"
          x={gX - 9}
          y={gY - 9}
          textAnchor="end"
          style={{ fill: '#17212b' }}
        >
          Inner gauge
        </text>
        <circle
          cx={outX}
          cy={outY}
          r={10}
          fill="none"
          stroke="#0b6e99"
          strokeWidth={2}
          className="pulse"
        />
        <path d={`M${outX},${outY - 3} l-6,-11 h12 z`} fill="#0b6e99" />
        <text className="t-label halo" x={outX + 14} y={outY - 6} style={{ fontWeight: 600 }}>
          Outlet gauge
        </text>
      </g>

      {/* Moving storm: radar footprint, cloud and rain */}
      <g className="storm">
        <ellipse
          cx={OX - 20}
          cy={groundY}
          rx={92}
          ry={46}
          fill={`url(#${ids.radar})`}
          style={{ mixBlendMode: 'multiply' }}
        />
        <g stroke="#5b9fd0" strokeWidth={1.3} strokeLinecap="round" opacity={0.85}>
          {stormRain.map((r, k) => (
            <line
              key={k}
              x1={OX - 20 + r.x}
              y1={groundY - 132 + (k % 3) * 6}
              x2={OX - 20 + r.x - 6}
              y2={groundY - 8 - Math.abs(r.x) * 0.25}
              className="fall"
              style={{ animationDelay: `${-r.d}s` }}
            />
          ))}
        </g>
        <g fill={`url(#${ids.cloud})`}>
          <ellipse cx={OX - 20} cy={groundY - 140} rx={74} ry={18} />
          <circle cx={OX - 52} cy={groundY - 150} r={20} />
          <circle cx={OX - 16} cy={groundY - 160} r={27} />
          <circle cx={OX + 22} cy={groundY - 150} r={19} />
        </g>
      </g>

      <text className="t-small" x={222} y={492}>
        {GRID} × {GRID} grid cells, each with its own soil, land use and slope
      </text>
    </g>
  )
}

function CellColumn({ ids }: { ids: Record<string, string> }) {
  const G = 220 // ground surface
  const RZ = G + 108 // bottom of root zone
  const WT = 376 // water table
  const BOT = 494
  const X0 = 752
  const X1 = 1080
  const bank = (y: number) => f1(1080 + ((y - G) / (366 - G)) * 32)
  return (
    <g>
      <defs>
        <clipPath id={ids.column}>
          <rect x={X0} y={G} width={1180 - X0} height={BOT - G} />
        </clipPath>
        <clipPath id={ids.channel}>
          <path d={`M1080,${G} L1112,366 L1150,366 L1180,${G} z`} />
        </clipPath>
      </defs>

      {/* Sky, sun and cloud */}
      <rect x={X0} y={48} width={1180 - X0} height={G - 48} fill={`url(#${ids.sky})`} />
      <g className="dry">
        <circle cx={1140} cy={84} r={17} fill="#ffd43b" />
        <circle cx={1140} cy={84} r={26} fill="#ffd43b" opacity={0.25} />
      </g>
      <g className="wet">
        <g stroke="#4a90c8" strokeWidth={1.2} strokeLinecap="round">
          {cellRain.map((r, k) => (
            <line
              key={k}
              x1={r.x}
              y1={108}
              x2={r.x - 5}
              y2={G - 6}
              className="fall"
              style={{ animationDelay: `${-r.d}s` }}
            />
          ))}
        </g>
        <g fill={`url(#${ids.cloud})`}>
          <ellipse cx={915} cy={98} rx={150} ry={15} />
          <circle cx={840} cy={88} r={22} />
          <circle cx={892} cy={80} r={30} />
          <circle cx={950} cy={84} r={26} />
          <circle cx={1000} cy={92} r={19} />
        </g>
        <text className="halo t-sym" x={1066} y={110} fill="#1c6aa8">
          P
        </text>
        <text className="halo t-small" x={1080} y={110}>
          precipitation
        </text>
      </g>

      {/* Evapotranspiration, mostly between storms */}
      <g className="dry">
        {[
          { x: 808, y: 116, d: 0 },
          { x: 834, y: 110, d: 0.9 },
          { x: 938, y: 200, d: 0.4 },
          { x: 1056, y: 204, d: 1.5 },
        ].map((e, k) => (
          <path
            key={k}
            d={`M${e.x},${e.y} q-5,-8 0,-16 q5,-8 0,-16`}
            fill="none"
            stroke="#e8590c"
            strokeWidth={1.6}
            strokeLinecap="round"
            markerEnd={`url(#${ids.arrowOrange})`}
            className="rise"
            style={{ animationDelay: `${-e.d}s` }}
          />
        ))}
        <text className="halo t-sym" x={852} y={98} fill="#c2410c">
          E
        </text>
        <text className="halo t-small" x={865} y={98}>
          evapotranspiration
        </text>
      </g>

      {/* Ground: surface fractions of the cell */}
      <rect x={X0} y={G} width={1180 - X0} height={BOT - G} fill={`url(#${ids.soil})`} />
      <g clipPath={`url(#${ids.column})`}>
        {Array.from({ length: 70 }, (_, k) => {
          const s = Math.sin(k * 12.9898) * 43758.5453
          const r = s - Math.floor(s)
          return (
            <circle
              key={k}
              cx={f1(X0 + ((k * 37) % 330))}
              cy={f1(G + 8 + r * (RZ - G - 12))}
              r={f1(0.8 + r * 1.4)}
              fill="#5e4430"
              opacity={0.35}
            />
          )
        })}
        {/* soil moisture */}
        <rect
          x={X0}
          y={G}
          width={X1 - X0}
          height={RZ - G}
          fill="#2f7fc0"
          opacity={0.42}
          className="moist"
        />
        {/* transition zone */}
        <rect x={X0} y={RZ} width={1180 - X0} height={WT - RZ + 30} fill="#b89470" opacity={0.55} />
        {/* groundwater */}
        <g className="gw">
          <rect x={X0} y={WT} width={1180 - X0} height={BOT - WT + 20} fill={`url(#${ids.gw})`} />
          <path
            d={`M${X0},${WT} q20,-3 40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0 t40,0`}
            fill="none"
            stroke="#d0ebff"
            strokeWidth={1.5}
          />
        </g>
      </g>
      <line x1={X0} y1={RZ} x2={X1} y2={RZ} stroke="#5e4430" strokeDasharray="5 4" />
      <line
        x1={X0}
        y1={G + 36}
        x2={X1}
        y2={G + 36}
        stroke="#fff"
        strokeDasharray="2 4"
        opacity={0.8}
      />
      <line
        x1={X0}
        y1={G + 80}
        x2={X1}
        y2={G + 80}
        stroke="#fff"
        strokeDasharray="2 4"
        opacity={0.8}
      />
      <text className="t-small t-light" x={X1 - 6} y={G + 32} textAnchor="end">
        field capacity θf
      </text>
      <text className="t-small t-light" x={X1 - 6} y={G + 76} textAnchor="end">
        wilting point θw
      </text>

      {/* Surface strip: vegetated, bare soil, impervious and open water parts */}
      <rect x={X0} y={G - 3} width={150} height={5} fill="#4f8a3c" />
      <rect x={902} y={G - 2} width={74} height={4} fill="#b0895f" />
      <rect x={976} y={G - 3} width={54} height={5} fill="#8d939a" />
      <path d={`M1030,${G} q24,14 48,0 z`} fill="#3f8fca" />
      <ellipse cx={940} cy={G - 1} rx={20} ry={3.2} fill="#3f8fca" className="puddle" />
      <g className="t-small t-light" style={{ fontSize: 10 }}>
        <text x={826} y={G + 14} textAnchor="middle">
          vegetated
        </text>
        <text x={939} y={G + 14} textAnchor="middle">
          bare soil
        </text>
        <text x={1003} y={G + 14} textAnchor="middle">
          impervious
        </text>
        <text x={1054} y={G + 22} textAnchor="middle">
          water
        </text>
      </g>

      {/* Tree with intercepted water */}
      <rect x={812} y={158} width={7} height={G - 158} fill="#6b4a2f" />
      <g>
        <ellipse cx={815} cy={142} rx={40} ry={26} fill="#2f6b2e" />
        <circle cx={795} cy={132} r={18} fill="#3d7f39" />
        <circle cx={832} cy={128} r={20} fill="#3a7a36" />
        <circle cx={815} cy={118} r={16} fill="#4a9145" />
      </g>
      <g className="wet" fill="#bfe3ff">
        {[
          [796, 128],
          [822, 120],
          [838, 136],
          [806, 146],
          [828, 150],
        ].map(([x, y], k) => (
          <circle key={k} cx={x} cy={y} r={2.3} />
        ))}
      </g>
      <text className="halo t-sym" x={860} y={146} fill="#2f6b2e">
        I
      </text>
      <text className="halo t-small" x={871} y={146}>
        interception
      </text>
      {/* grass */}
      <g stroke="#4f8a3c" strokeWidth={1.2}>
        {Array.from({ length: 16 }, (_, k) => (
          <path key={k} d={`M${760 + k * 9},${G - 2} l-2,-6 M${762 + k * 9},${G - 2} l2,-7`} />
        ))}
      </g>

      {/* Channel cross-section */}
      <path d={`M1080,${G} L1112,366 L1150,366 L1180,${G} z`} fill={`url(#${ids.sky})`} />
      <g clipPath={`url(#${ids.channel})`}>
        <rect x={1080} y={262} width={100} height={104} fill="#2f86c6" className="river" />
      </g>
      <path
        d={`M1080,${G} L1112,366 L1150,366 L1180,${G}`}
        fill="none"
        stroke="#5e4430"
        strokeWidth={2}
      />
      <circle cx={1131} cy={338} r={7} fill="none" stroke="#fff" strokeWidth={1.5} />
      <circle cx={1131} cy={338} r={2} fill="#fff" />
      <text className="t-label" x={1131} y={246} textAnchor="middle" style={{ fontWeight: 600 }}>
        River
      </text>

      {/* Fluxes */}
      <path
        d={`M958,${G - 7} L1078,${G - 7} Q1090,${G - 6} 1094,${G + 22}`}
        fill="none"
        stroke="#1c6aa8"
        strokeWidth={3}
        markerEnd={`url(#${ids.arrowBlue})`}
        className="flow quick"
      />
      <text className="halo t-sym" x={958} y={G - 32} fill="#1c6aa8">
        S
      </text>
      <text className="halo t-small" x={971} y={G - 32}>
        surface runoff
      </text>
      <text className="halo t-eq" x={958} y={G - 17} fill="#1c6aa8">
        C(P−I)(θ/θs)^α
      </text>

      <path
        d={`M1004,${G + 58} L${bank(G + 58) - 2},${G + 58}`}
        fill="none"
        stroke="#d0ebff"
        strokeWidth={3}
        markerEnd={`url(#${ids.arrowLight})`}
        className="flow slow"
      />
      <text className="t-sym t-light" x={922} y={G + 62}>
        F
      </text>
      <text className="t-small t-light" x={934} y={G + 62}>
        interflow
      </text>

      <g stroke="#d0ebff" strokeWidth={2} fill="none">
        {[790, 870, 950].map((x) => (
          <path
            key={x}
            d={`M${x},${RZ - 10} L${x},${WT + 4}`}
            markerEnd={`url(#${ids.arrowLight})`}
            className="seep"
          />
        ))}
      </g>
      <text className="t-sym t-light" x={970} y={RZ + 26}>
        R
      </text>
      <text className="t-small t-light" x={983} y={RZ + 26}>
        percolation = K(θ)
      </text>

      <path
        d={`M968,462 L1131,462 L1131,${366 + 8}`}
        fill="none"
        stroke="#e7f5ff"
        strokeWidth={3}
        markerEnd={`url(#${ids.arrowLight})`}
        className="flow slow"
      />
      <text className="t-sym t-light" x={X0 + 8} y={424}>
        G
      </text>
      <text className="t-small t-light" x={X0 + 22} y={424}>
        groundwater, a linear reservoir per subbasin
      </text>
      <text className="t-eq t-light" x={X0 + 8} y={444}>
        QG = m6·G baseflow
      </text>
      <text className="t-eq t-light" x={X0 + 8} y={482} style={{ opacity: 0.9 }}>
        D·dθ/dt = P − I − S − E − R − F
      </text>
      <text className="t-small t-light" x={X0 + 8} y={G + 100}>
        Root zone (depth D), soil moisture θ
      </text>
    </g>
  )
}

function Hydrograph({
  clipId,
  px0,
  px1,
  inset,
}: {
  clipId: string
  px0: number
  px1: number
  inset: boolean
}) {
  const PX0 = px0
  const PX1 = px1
  const tx = (t: number) => f1(PX0 + (t / (HOURS - 1)) * (PX1 - PX0))
  const band = (lower: number[], upper: number[]) =>
    [
      ...upper.map((q, t) => `${tx(t)},${qy(q)}`),
      ...lower.map((q, t) => `${tx(t)},${qy(q)}`).reverse(),
    ].join(' ')
  const barW = (PX1 - PX0) / HOURS
  return (
    <g>
      <defs>
        <clipPath id={clipId}>
          <rect
            x={PX0}
            y={PY0 - 4}
            width={PX1 - PX0 + 2}
            height={PY1 - PY0 + 6}
            className="reveal"
          />
        </clipPath>
      </defs>
      {[0, 0.25, 0.5, 0.75, 1].map((k) => (
        <line
          key={k}
          x1={PX0}
          x2={PX1}
          y1={f1(PY1 - k * 112)}
          y2={f1(PY1 - k * 112)}
          stroke="#eef2f5"
        />
      ))}
      <g clipPath={`url(#${clipId})`}>
        {storm.rain.map((r, t) =>
          r > 0 ? (
            <rect
              key={t}
              x={f1(PX0 + t * barW + 1)}
              y={PY0}
              width={f1(barW - 2)}
              height={f1((r / rMax) * 44)}
              fill="#9ec5dd"
            />
          ) : null,
        )}
        <polygon points={band(zeros, lvlBase)} fill="#1f5f8b" />
        <polygon points={band(lvlBase, lvlInter)} fill="#4a9bd1" />
        <polygon points={band(lvlInter, lvlAll)} fill="#a9d8f5" />
        <polyline
          points={lvlAll.map((q, t) => `${tx(t)},${qy(q)}`).join(' ')}
          fill="none"
          stroke="#0b3d5c"
          strokeWidth={2}
        />
      </g>
      <line
        x1={PX0}
        y1={PY0}
        x2={PX0}
        y2={PY1}
        className="cursor"
        style={{ '--dx': `${PX1 - PX0}px` } as CSSProperties}
        stroke="#e8590c"
        strokeWidth={1.5}
      />
      <line x1={PX0} y1={PY1} x2={PX1} y2={PY1} stroke="#17212b" />
      <line x1={PX0} y1={PY0} x2={PX1} y2={PY0} stroke="#9ec5dd" />
      {[0, 12, 24, 36, 48, 60, 72].map((h) => (
        <g key={h}>
          <line
            x1={tx(Math.min(h, HOURS - 1))}
            x2={tx(Math.min(h, HOURS - 1))}
            y1={PY1}
            y2={PY1 + 4}
            stroke="#17212b"
          />
          <text className="t-small" x={tx(Math.min(h, HOURS - 1))} y={PY1 + 16} textAnchor="middle">
            {h}
          </text>
        </g>
      ))}
      <text className="t-small" x={PX1} y={PY1 + 16} dx={14}>
        h
      </text>
      <text className="t-small" x={PX0 - 10} y={PY0 + 12} textAnchor="end" fill="#3b82b4">
        rain
      </text>
      <text className="t-small" x={PX0 - 10} y={PY1 - 4} textAnchor="end">
        flow
      </text>
      <text
        className="t-small"
        transform={`translate(${PX0 - 40},${PY1 - 56}) rotate(-90)`}
        textAnchor="middle"
      >
        Q at outlet
      </text>
      <g
        transform={inset ? `translate(${PX1 - 178},${PY0 + 58})` : `translate(${PX0},${PY1 + 32})`}
      >
        {[
          { c: '#a9d8f5', l: 'Surface runoff' },
          { c: '#4a9bd1', l: 'Interflow' },
          { c: '#1f5f8b', l: 'Baseflow (groundwater)' },
        ].map((e, k) => (
          <g key={e.l} transform={`translate(0,${k * 18})`}>
            <rect width={12} height={12} rx={2} fill={e.c} />
            <text className="t-small" x={18} y={10} style={{ fill: '#17212b' }}>
              {e.l}
            </text>
          </g>
        ))}
      </g>

      {inset && <IuhInset />}
    </g>
  )
}

function IuhInset() {
  return (
    <g>
      {/* IUH inset */}
      <rect
        x={IX0 - 12}
        y={PY0 - 8}
        width={IX1 - IX0 + 24}
        height={PY1 - PY0 + 24}
        rx={8}
        fill="#f3f7f9"
      />
      <text className="t-label" x={IX0} y={PY0 + 10} style={{ fontWeight: 600 }}>
        Cell response U(t)
      </text>
      <text className="t-small" x={IX0} y={PY0 + 24}>
        diffusive-wave path to the outlet
      </text>
      <line x1={IX0} y1={IY1} x2={IX1} y2={IY1} stroke="#17212b" />
      <polyline points={iuhPath(3, 1.2, iuhPeak)} fill="none" stroke="#0b6e99" strokeWidth={2} />
      <polyline points={iuhPath(10, 3.6, iuhPeak)} fill="none" stroke="#e8590c" strokeWidth={2} />
      <text className="t-small" x={IX0 + 30} y={IY0 + 22} fill="#0b6e99">
        near cell
      </text>
      <text className="t-small" x={IX0 + 104} y={IY0 + 74} fill="#c2410c">
        far cell
      </text>
      <text className="t-small" x={IX1} y={IY1 + 14} textAnchor="end">
        time after rain →
      </text>
    </g>
  )
}

function Legend({ columns }: { columns: 1 | 2 }) {
  const items: { el: ReactNode; label: string }[] = [
    ...(['forest', 'grass', 'crop', 'urban'] as const).map((k) => ({
      el: <rect width={14} height={14} rx={2} fill={shade(LAND[k].rgb, 1)} />,
      label: LAND[k].label,
    })),
    {
      el: (
        <line x1={0} y1={7} x2={14} y2={7} stroke="#3fa3dc" strokeWidth={4} strokeLinecap="round" />
      ),
      label: 'River network',
    },
    {
      el: (
        <line x1={0} y1={7} x2={14} y2={7} stroke="#e8590c" strokeWidth={2} strokeDasharray="3 3" />
      ),
      label: 'Flow path of one cell',
    },
    {
      el: <ellipse cx={7} cy={7} rx={8} ry={5} fill="#1e6ebe" opacity={0.45} />,
      label: 'Storm (radar rainfall)',
    },
    { el: <path d="M7,13 l-6,-11 h12 z" fill="#0b6e99" />, label: 'Gauge' },
  ]
  return (
    <g transform={columns === 1 ? 'translate(28,548)' : 'translate(16,30)'}>
      <text className="t-label" style={{ fontWeight: 700 }}>
        Legend
      </text>
      {items.map((it, k) => (
        <g
          key={it.label}
          transform={
            columns === 1
              ? `translate(0,${14 + k * 22})`
              : `translate(${(k % 2) * 186},${14 + Math.floor(k / 2) * 22})`
          }
        >
          {it.el}
          <text className="t-small" x={22} y={11} style={{ fill: '#17212b' }}>
            {it.label}
          </text>
        </g>
      ))}
    </g>
  )
}

/**
 * Animated concept of the fully distributed WetSpa model: GIS input layers, the grid-cell
 * catchment under a passing storm, the water balance inside one cell, and the routed outlet
 * hydrograph. Pure SVG and CSS, no data needed.
 */
export function WetSpaConcept() {
  const raw = useId().replace(/[^a-zA-Z0-9]/g, '')
  const [playing, setPlaying] = useState(true)
  const names = [
    'title',
    'desc',
    'sky',
    'soil',
    'gw',
    'radar',
    'cloud',
    'column',
    'channel',
    'revealWide',
    'revealNarrow',
    'arrowBlue',
    'arrowLight',
    'arrowOrange',
  ] as const
  const ids = Object.fromEntries(names.map((n) => [n, `wc${raw}-${n}`])) as Record<
    (typeof names)[number],
    string
  >

  const panel = (key: string, className: string, viewBox: string, children: ReactNode) => (
    <svg
      key={key}
      className={`wc wc-panel ${className}`}
      xmlns="http://www.w3.org/2000/svg"
      viewBox={viewBox}
      aria-hidden="true"
      focusable="false"
    >
      {children}
    </svg>
  )

  return (
    <figure className="concept">
      <div
        className={playing ? 'concept-grid' : 'concept-grid paused'}
        role="img"
        aria-labelledby={`${ids.title} ${ids.desc}`}
      >
        <span id={ids.title} className="sr-only">
          How the fully distributed WetSpa model works
        </span>
        <span id={ids.desc} className="sr-only">
          Animated concept. Rainfall, land use, soil and elevation maps feed a catchment divided
          into grid cells. A storm crosses the catchment. Inside every cell, rain is split into
          interception, surface runoff, infiltration, evapotranspiration, interflow and percolation
          to groundwater. Runoff from each cell is routed along its flow path to the outlet, where
          surface runoff, interflow and baseflow add up to the river hydrograph.
        </span>
        <svg className="wc wc-defs" aria-hidden="true" focusable="false">
          <style>{STYLE}</style>
          <defs>
            <linearGradient id={ids.sky} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#dcecf7" />
              <stop offset="1" stopColor="#f6fafc" />
            </linearGradient>
            <linearGradient id={ids.soil} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#9a7350" />
              <stop offset="0.45" stopColor="#80603f" />
              <stop offset="1" stopColor="#6a4f36" />
            </linearGradient>
            <linearGradient id={ids.gw} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#5d93bd" />
              <stop offset="1" stopColor="#2f5f84" />
            </linearGradient>
            <radialGradient id={ids.radar}>
              <stop offset="0" stopColor="#1e4fa8" stopOpacity="0.55" />
              <stop offset="0.5" stopColor="#2b7bd0" stopOpacity="0.35" />
              <stop offset="1" stopColor="#5fb0ea" stopOpacity="0" />
            </radialGradient>
            <linearGradient id={ids.cloud} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#eef2f6" />
              <stop offset="1" stopColor="#aebccb" />
            </linearGradient>
            <Arrow id={ids.arrowBlue} color="#1c6aa8" />
            <Arrow id={ids.arrowLight} color="#d0ebff" />
            <Arrow id={ids.arrowOrange} color="#e8590c" />
          </defs>
        </svg>

        {panel(
          'inputs-narrow',
          'p-inputs only-narrow',
          '0 0 390 300',
          <>
            <Badge x={12} y={32} n={1} title="Input maps" />
            <InputLayers layout="grid" />
          </>,
        )}
        {panel(
          'inputs-wide',
          'p-inputs only-wide',
          '8 8 188 496',
          <>
            <Badge x={20} y={36} n={1} title="Input maps" />
            <InputLayers layout="column" />
          </>,
        )}
        {panel(
          'catchment',
          'p-catchment',
          '204 8 524 496',
          <>
            <Badge x={216} y={36} n={2} title="Grid-cell catchment" />
            <Catchment ids={ids} />
          </>,
        )}
        {panel(
          'cell',
          'p-cell',
          '736 8 456 496',
          <>
            <Badge x={748} y={36} n={3} title="Water balance in each cell" />
            <CellColumn ids={ids} />
          </>,
        )}
        {panel(
          'hydro-wide',
          'p-hydro only-wide',
          '204 512 988 240',
          <>
            <Badge x={216} y={540} n={4} title="Routing to the outlet" />
            <Hydrograph clipId={ids.revealWide} px0={PX0} px1={PX1} inset />
          </>,
        )}
        {panel(
          'hydro-narrow',
          'p-hydro only-narrow',
          '0 516 400 290',
          <>
            <Badge x={12} y={540} n={4} title="Routing to the outlet" />
            <Hydrograph clipId={ids.revealNarrow} px0={58} px1={372} inset={false} />
          </>,
        )}
        {panel('iuh-narrow', 'p-iuh only-narrow', '944 544 248 200', <IuhInset />)}
        {panel('legend-wide', 'p-legend only-wide', '8 512 188 240', <Legend columns={1} />)}
        {panel('legend-narrow', 'p-legend only-narrow', '0 0 390 140', <Legend columns={2} />)}
      </div>
      <figcaption>
        <button type="button" className="button small" onClick={() => setPlaying((p) => !p)}>
          {playing ? 'Pause animation' : 'Play animation'}
        </button>
        <span>
          Concept, not model output. A storm crosses the grid; each cell keeps its own water
          balance, and its runoff travels its own flow path, so the outlet hydrograph is the sum of
          every cell’s response.
        </span>
      </figcaption>
    </figure>
  )
}
