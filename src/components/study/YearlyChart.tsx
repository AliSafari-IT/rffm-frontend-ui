import { useId, useState } from 'react'
import { numberText } from '../../data/studies'
import { ALTERNATIVE_COLOR, BASELINE_COLOR } from './FlowOfRuns'

const [W, H] = [960, 260]
const M = { top: 14, right: 20, bottom: 30, left: 64 }

export interface Yearly {
  year: number
  before: number
  after?: number
}

/** Steps of 1, 2 or 5 that lie inside the range. */
function ticksBetween(low: number, high: number): number[] {
  const rough = (high - low) / 4
  const size = 10 ** Math.floor(Math.log10(rough))
  const step = [1, 2, 5, 10].map((n) => n * size).find((each) => each >= rough) ?? rough
  const first = Math.ceil(low / step)
  const count = Math.floor(high / step) - first + 1
  return Array.from({ length: count }, (_, i) => Number(((first + i) * step).toPrecision(12)))
}

/** A value per year, with its straight line, or before and after a change. */
export function YearlyChart(props: {
  title: string
  unit: string
  values: Yearly[]
  line?: (year: number) => number
}) {
  const { title, unit, values, line } = props
  const titleId = useId()
  const [over, setOver] = useState<number>()
  const first = values[0]?.year ?? 0
  const last = values.at(-1)?.year ?? 1
  const all = values.flatMap((each) => [each.before, each.after ?? each.before])
  if (line) all.push(line(first), line(last))
  const [least, most] = [Math.min(...all), Math.max(...all)]
  const room = (most - least || Math.abs(most) || 1) * 0.1
  const [low, high] = [least - room, most + room]
  const x = (year: number) =>
    M.left + ((year - first + 0.5) / (last - first + 1)) * (W - M.left - M.right)
  const y = (value: number) =>
    H - M.bottom - ((value - low) / (high - low)) * (H - M.top - M.bottom)
  const path = (of: (each: Yearly) => number) =>
    values.map((each, i) => `${i ? 'L' : 'M'}${x(each.year)} ${y(of(each))}`).join('')
  const changed = values.some((each) => each.after !== undefined)
  const every = Math.ceil(values.length / 12)
  const at = values.find((each) => each.year === over)
  return (
    <figure className="chart">
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={titleId}>
          <title id={titleId}>{`${title} per year, ${unit}`}</title>
          {ticksBetween(low, high).map((value) => (
            <g key={value}>
              <line x1={M.left} x2={W - M.right} y1={y(value)} y2={y(value)} className="grid" />
              <text x={M.left - 8} y={y(value) + 4} className="tick" textAnchor="end">
                {value}
              </text>
            </g>
          ))}
          {values
            .filter((_, i) => i % every === 0)
            .map(({ year }) => (
              <text key={year} x={x(year)} y={H - 10} className="tick" textAnchor="middle">
                {year}
              </text>
            ))}
          {line && (
            <line
              x1={x(first)}
              x2={x(last)}
              y1={y(line(first))}
              y2={y(line(last))}
              stroke={ALTERNATIVE_COLOR}
              strokeWidth={2}
              strokeDasharray="8 5"
            />
          )}
          <path
            d={path((each) => each.before)}
            fill="none"
            stroke={BASELINE_COLOR}
            strokeWidth={2}
          />
          {changed && (
            <path
              d={path((each) => each.after ?? each.before)}
              fill="none"
              stroke={ALTERNATIVE_COLOR}
              strokeWidth={2}
              strokeDasharray="8 5"
            />
          )}
          {values.map((each) => (
            <g
              key={each.year}
              onPointerEnter={() => setOver(each.year)}
              onPointerLeave={() => setOver(undefined)}
            >
              <rect
                x={x(each.year) - (x(first + 1) - x(first)) / 2}
                y={M.top}
                width={x(first + 1) - x(first)}
                height={H - M.top - M.bottom}
                fill="transparent"
              />
              <circle
                cx={x(each.year)}
                cy={y(each.before)}
                r={4}
                fill={BASELINE_COLOR}
                stroke="#fff"
                strokeWidth={2}
              />
            </g>
          ))}
        </svg>
      </div>
      <figcaption>
        <ul className="legend">
          <li>
            <span className="mark" style={{ background: BASELINE_COLOR }} /> {title}, {unit}
          </li>
          {(line || changed) && (
            <li>
              <span className="mark" style={{ background: ALTERNATIVE_COLOR }} />{' '}
              {line ? 'Straight line through them (dashed)' : 'After the change (dashed)'}
            </li>
          )}
        </ul>
        <p className="readout" aria-live="polite">
          {at
            ? `${at.year}: ${numberText(at.before)} ${unit}${at.after === undefined ? '' : `, after the change ${numberText(at.after)} ${unit}`}`
            : 'Point at a year to read it.'}
        </p>
      </figcaption>
    </figure>
  )
}
