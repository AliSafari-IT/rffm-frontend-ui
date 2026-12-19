import { useId, useState, type PointerEvent } from 'react'
import { linePath, niceTicks } from './chartMath'

export interface Line {
  id: string
  label: string
  values: number[]
  color: string
  dashed?: boolean
}

interface Props {
  time: string[]
  rain: number[]
  lines: Line[]
  title: string
}

const W = 960
const H = 420
const M = { top: 12, right: 16, bottom: 34, left: 56 }
const RAIN_H = 90 // height of the hanging rainfall bars
const GAP = 30

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function Hydrograph({ time, rain, lines, title }: Props) {
  const titleId = useId()
  const sliderId = useId()
  const [hover, setHover] = useState<number | null>(null)
  const n = time.length
  const plotW = W - M.left - M.right
  const qTop = M.top + RAIN_H + GAP
  const qH = H - qTop - M.bottom

  const qMax = Math.max(0, ...lines.flatMap((l) => l.values))
  const qTicks = niceTicks(qMax)
  const qScale = qTicks[qTicks.length - 1] ?? 1
  const rMax = Math.max(1, ...rain)
  const rScale = niceTicks(rMax, 2).at(-1) ?? 1
  const rTicks = [0, rScale] // the rain panel is small: label its ends only

  const x = (i: number) => M.left + (n > 1 ? (i / (n - 1)) * plotW : 0)
  const yQ = (v: number) => qTop + qH - (v / qScale) * qH
  const yR = (v: number) => M.top + (v / rScale) * RAIN_H
  const barW = Math.max(1, plotW / Math.max(n, 1) - 0.5)

  const monthStarts = time
    .map((t, i) => ({ t, i }))
    .filter(({ t }, i) => i === 0 || t.slice(8, 10) === '01')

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
          viewBox={`0 0 ${W} ${H}`}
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
          {rain.map((r, i) =>
            r > 0 ? (
              <rect
                key={i}
                x={x(i) - barW / 2}
                y={M.top}
                width={barW}
                height={yR(r) - M.top}
                className="rain"
              />
            ) : null,
          )}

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
            y={qTop + qH / 2}
            className="axis-label"
            textAnchor="middle"
            transform={`rotate(-90 ${M.left - 44} ${qTop + qH / 2})`}
          >
            m³/s
          </text>
          {monthStarts.map(({ t, i }) => (
            <text key={t} x={x(i)} y={H - M.bottom + 20} className="tick" textAnchor="start">
              {MONTHS[Number(t.slice(5, 7)) - 1]}
              {t.slice(5, 7) === '01' || i === 0 ? ` ${t.slice(0, 4)}` : ''}
            </text>
          ))}
          {lines.map((l) => (
            <path
              key={l.id}
              d={linePath(l.values, x, yQ)}
              fill="none"
              stroke={l.color}
              strokeWidth={l.dashed ? 1.6 : 2}
              strokeDasharray={l.dashed ? '5 4' : undefined}
              strokeLinejoin="round"
              data-testid={`line-${l.id}`}
            />
          ))}

          {hover !== null && (
            <line x1={x(hover)} x2={x(hover)} y1={M.top} y2={qTop + qH} className="cursor" />
          )}
          <rect
            x={M.left}
            y={M.top}
            width={plotW}
            height={qTop + qH - M.top}
            fill="transparent"
            onPointerMove={onMove}
          />
        </svg>
      </div>

      <figcaption>
        <ul className="legend">
          <li>
            <span className="swatch rain" /> Rainfall
          </li>
          {lines.map((l) => (
            <li key={l.id}>
              <span className="swatch" style={{ background: l.color }} /> {l.label}
            </li>
          ))}
        </ul>
        <div className="day">
          {/* Keyboard and touch access to the daily values; the pointer moves it too. */}
          <label htmlFor={sliderId}>Day</label>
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
            'Point at the chart, or use the day slider, to read daily values.'
          ) : (
            <>
              <strong>{time[hover]}</strong> · rain {rain[hover]?.toFixed(1)} mm
              {lines.map((l) => (
                <span key={l.id}>
                  {' '}
                  · {l.label} {l.values[hover]?.toFixed(3)} m³/s
                </span>
              ))}
            </>
          )}
        </p>
      </figcaption>
    </figure>
  )
}
