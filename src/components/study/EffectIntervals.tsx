import { useId } from 'react'
import { ALTERNATIVE_COLOR } from './FlowOfRuns'

export interface IntervalRow {
  label: string
  low: number
  median: number
  high: number
}

const W = 960
const M = { top: 8, right: 30, bottom: 46, left: 24 }
const ROW = 58

/** Steps of 1, 2 or 5 that cover both ends and zero. */
function ticksAround(low: number, high: number): number[] {
  const [from, to] = [Math.min(low, 0), Math.max(high, 0)]
  const rough = (to - from || 1) / 6
  const power = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * power).find((n) => n >= rough) ?? 10 * power
  const first = Math.floor(from / step + 1e-9)
  const last = Math.max(Math.ceil(to / step - 1e-9), first + 1)
  return Array.from({ length: last - first + 1 }, (_, i) =>
    Number(((first + i) * step).toPrecision(12)),
  )
}

/** One line for each alternative: where 90 in 100 parameter sets lie, and their median. */
export function EffectIntervals(props: { rows: IntervalRow[]; title: string; unit: string }) {
  const { rows, title, unit } = props
  const titleId = useId()
  const ticks = ticksAround(
    Math.min(...rows.map((row) => row.low)),
    Math.max(...rows.map((row) => row.high)),
  )
  const [from, to] = [ticks[0] ?? 0, ticks.at(-1) ?? 1]
  const height = M.top + rows.length * ROW + M.bottom
  const x = (value: number) => M.left + ((value - from) / (to - from)) * (W - M.left - M.right)
  return (
    <figure className="chart">
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-labelledby={titleId}>
          <title id={titleId}>{title}</title>
          {ticks.map((value) => (
            <g key={value}>
              <line
                x1={x(value)}
                x2={x(value)}
                y1={M.top}
                y2={height - M.bottom}
                className="grid"
                style={value === 0 ? { stroke: 'currentColor' } : undefined}
              />
              <text x={x(value)} y={height - M.bottom + 18} className="tick" textAnchor="middle">
                {String(value).replace('-', '−')}
              </text>
            </g>
          ))}
          <text x={W / 2} y={height - 6} className="axis-label" textAnchor="middle">
            Change from the baseline, {unit}
          </text>
          {rows.map((row, i) => {
            const y = M.top + i * ROW + 40
            return (
              <g key={i}>
                <text x={M.left + 4} y={y - 18} className="axis-label">
                  {row.label}
                </text>
                <line
                  x1={x(row.low)}
                  x2={x(row.high)}
                  y1={y}
                  y2={y}
                  stroke={ALTERNATIVE_COLOR}
                  strokeWidth={4}
                  strokeLinecap="round"
                />
                <circle
                  cx={x(row.median)}
                  cy={y}
                  r={7}
                  fill={ALTERNATIVE_COLOR}
                  stroke="#fff"
                  strokeWidth={2}
                />
              </g>
            )
          })}
        </svg>
      </div>
      <figcaption>The mark is the median of the sets. 90 in 100 sets lie on the line.</figcaption>
    </figure>
  )
}
