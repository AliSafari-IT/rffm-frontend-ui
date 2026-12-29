import { useId, useMemo, useState, type PointerEvent } from 'react'
import { linePath, maxOf, niceTicks, thin, timeTicks } from './chartMath'

export interface Line {
  id: string
  label: string
  /** null where a value is missing */
  values: (number | null)[]
  color: string
  dashed?: boolean
}

interface Props {
  time: string[]
  /** Left out: the chart has no part for the rain. */
  rain?: number[]
  lines: Line[]
  title: string
  /** What one step is called in the controls. */
  stepName?: string
}

const W = 960
const H = 420
const M = { top: 12, right: 16, bottom: 34, left: 56 }
const RAIN_H = 90 // height of the hanging rainfall bars
const GAP = 30
const PLOT_W = W - M.left - M.right
const Q_TOP = M.top + RAIN_H + GAP
const Q_H = H - Q_TOP - M.bottom

const xAt = (i: number, n: number) => M.left + (n > 1 ? (i / (n - 1)) * PLOT_W : 0)

const NO_RAIN: number[] = []

export function Hydrograph({ time, rain: given, lines, title, stepName = 'Day' }: Props) {
  const rain = given ?? NO_RAIN
  const top = given ? 0 : Q_TOP - M.top // cuts the part for the rain off
  const titleId = useId()
  const sliderId = useId()
  const [hoverStep, setHover] = useState<number | null>(null)
  const n = time.length
  // Another, shorter series may have been loaded since the last hover.
  const hover = hoverStep !== null && hoverStep < n ? hoverStep : null
  // Long hourly runs have far more steps than pixels: scale and paths are worked out once per
  // data set, not on every pointer move.
  const { qTicks, qScale, rScale, paths, bars, ticks } = useMemo(() => {
    const qTicks = niceTicks(maxOf(lines.map((l) => l.values)))
    const qScale = qTicks[qTicks.length - 1] ?? 1
    const rScale = niceTicks(Math.max(1, maxOf([rain])), 2).at(-1) ?? 1
    const x = (i: number) => xAt(i, n)
    const paths = lines.map((l) => {
      const keep = thin(l.values, PLOT_W)
      return linePath(
        keep.map((i) => l.values[i] ?? null),
        (k) => x(keep[k] ?? 0),
        (v) => Q_TOP + Q_H - (v / qScale) * Q_H,
      )
    })
    const bars = thin(rain, PLOT_W).flatMap((i) => {
      const v = rain[i] ?? 0
      return v > 0 ? [{ i, x: x(i), h: (v / rScale) * RAIN_H }] : []
    })
    return { qTicks, qScale, rScale, paths, bars, ticks: timeTicks(time) }
  }, [time, rain, lines, n])

  const rTicks = [0, rScale] // the rain panel is small: label its ends only
  const x = (i: number) => xAt(i, n)
  const yQ = (v: number) => Q_TOP + Q_H - (v / qScale) * Q_H
  const yR = (v: number) => M.top + (v / rScale) * RAIN_H
  const barW = Math.max(1, PLOT_W / Math.max(n, 1) - 0.5)

  function onMove(e: PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect()
    const frac = (e.clientX - box.left) / box.width
    setHover(Math.min(n - 1, Math.max(0, Math.round(frac * (n - 1)))))
  }

  return (
    <figure className="chart">
      {/* Scrolls sideways on narrow screens, so the labels stay readable. */}
      <div className="plot">
        <svg
          viewBox={`0 ${top} ${W} ${H - top}`}
          role="img"
          aria-labelledby={titleId}
          preserveAspectRatio="xMidYMid meet"
        >
          <title id={titleId}>{title}</title>

          {/* rainfall, hanging from the top */}
          {rTicks.map((t) => (
            <text key={`r${t}`} x={M.left - 8} y={yR(t) + 4} className="tick" textAnchor="end">
              {t}
            </text>
          ))}
          <text
            x={M.left - 44}
            y={M.top + RAIN_H / 2}
            className="axis-label"
            textAnchor="middle"
            transform={`rotate(-90 ${M.left - 44} ${M.top + RAIN_H / 2})`}
          >
            mm
          </text>
          {bars.map((b) => (
            <rect
              key={b.i}
              x={b.x - barW / 2}
              y={M.top}
              width={barW}
              height={b.h}
              className="rain"
            />
          ))}

          {/* discharge */}
          {qTicks.map((t) => (
            <g key={`q${t}`}>
              <line x1={M.left} x2={W - M.right} y1={yQ(t)} y2={yQ(t)} className="grid" />
              <text x={M.left - 8} y={yQ(t) + 4} className="tick" textAnchor="end">
                {t}
              </text>
            </g>
          ))}
          <text
            x={M.left - 44}
            y={Q_TOP + Q_H / 2}
            className="axis-label"
            textAnchor="middle"
            transform={`rotate(-90 ${M.left - 44} ${Q_TOP + Q_H / 2})`}
          >
            m³/s
          </text>
          {ticks.map(({ i, label }) => (
            <text key={i} x={x(i)} y={H - M.bottom + 20} className="tick" textAnchor="start">
              {label}
            </text>
          ))}
          {lines.map((l, k) => (
            <path
              key={l.id}
              d={paths[k]}
              fill="none"
              stroke={l.color}
              strokeWidth={l.dashed ? 1.6 : 2}
              strokeDasharray={l.dashed ? '5 4' : undefined}
              strokeLinejoin="round"
              data-testid={`line-${l.id}`}
            />
          ))}

          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={Q_TOP + Q_H} className="cursor" />
          )}
          <rect
            x={M.left}
            y={M.top}
            width={PLOT_W}
            height={Q_TOP + Q_H - M.top}
            fill="transparent"
            onPointerMove={onMove}
          />
        </svg>
      </div>

      <figcaption>
        <ul className="legend">
          {given && (
            <li>
              <span className="swatch rain" /> Rainfall
            </li>
          )}
          {lines.map((l) => (
            <li key={l.id}>
              <span className="swatch" style={{ background: l.color }} /> {l.label}
            </li>
          ))}
        </ul>
        <div className="day">
          {/* Keyboard and touch access to the values; the pointer moves it too. */}
          <label htmlFor={sliderId}>{stepName}</label>
          <input
            id={sliderId}
            type="range"
            min={0}
            max={Math.max(0, n - 1)}
            value={hover ?? 0}
            aria-valuetext={time[hover ?? 0]}
            onChange={(e) => setHover(Number(e.target.value))}
          />
        </div>
        <p className="readout" aria-live="polite">
          {hover === null ? (
            `Point at the chart, or use the ${stepName.toLowerCase()} slider, to read values.`
          ) : (
            <>
              <strong>{time[hover]}</strong>
              {given && ` · rain ${rain[hover]?.toFixed(1)} mm`}
              {lines.map((l) => (
                <span key={l.id}>
                  {' '}
                  · {l.label}{' '}
                  {l.values[hover] == null ? 'missing' : `${l.values[hover].toFixed(3)} m³/s`}
                </span>
              ))}
            </>
          )}
        </p>
      </figcaption>
    </figure>
  )
}
