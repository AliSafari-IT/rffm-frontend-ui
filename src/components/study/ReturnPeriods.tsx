import { useId, useState } from 'react'
import { numberText } from '../../data/studies'
import { niceTicks } from '../chartMath'

export interface RankedRun {
  label: string
  color: string
  points: { return_period_years: number; peak_m3s: number }[]
}

const [W, H] = [960, 340]
const M = { top: 14, right: 24, bottom: 46, left: 64 }
const YEARS = [1, 1.5, 2, 3, 5, 10, 20, 50, 100, 200]

/** The annual maxima by rank. Points only: no distribution is fitted. */
export function ReturnPeriods({ runs }: { runs: RankedRun[] }) {
  const titleId = useId()
  const [over, setOver] = useState<[run: number, point: number]>()
  const all = runs.flatMap((run) => run.points)
  const ticks = niceTicks(Math.max(...all.map((point) => point.peak_m3s)))
  const top = ticks.at(-1) ?? 1
  const longest = Math.max(...all.map((point) => point.return_period_years))
  const far = Math.log(longest * 1.08)
  const x = (years: number) => M.left + (Math.log(years) / far) * (W - M.left - M.right)
  const y = (flow: number) => H - M.bottom - (flow / top) * (H - M.top - M.bottom)
  const at = over && runs[over[0]]?.points[over[1]]
  return (
    <figure className="chart">
      <div className="plot">
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={titleId}>
          <title id={titleId}>Highest flow of each water year against its return period</title>
          {ticks.map((flow) => (
            <g key={flow}>
              <line x1={M.left} x2={W - M.right} y1={y(flow)} y2={y(flow)} className="grid" />
              <text x={M.left - 8} y={y(flow) + 4} className="tick" textAnchor="end">
                {flow}
              </text>
            </g>
          ))}
          {YEARS.filter((years) => years <= longest * 1.08).map((years) => (
            <text
              key={years}
              x={x(years)}
              y={H - M.bottom + 18}
              className="tick"
              textAnchor="middle"
            >
              {years}
            </text>
          ))}
          <text x={(M.left + W - M.right) / 2} y={H - 6} className="axis-label" textAnchor="middle">
            Return period, years
          </text>
          <text
            x={16}
            y={H / 2 - 16}
            className="axis-label"
            textAnchor="middle"
            transform={`rotate(-90 16 ${H / 2 - 16})`}
          >
            m³/s
          </text>
          {runs.map((run, r) =>
            run.points.map((point, p) => (
              <g
                key={`${r} ${p}`}
                transform={`translate(${x(point.return_period_years)} ${y(point.peak_m3s)})`}
                onPointerEnter={() => setOver([r, p])}
                onPointerLeave={() => setOver(undefined)}
              >
                <circle r={13} fill="transparent" />
                {/* The shapes differ too, for people who do not see the colours. */}
                {r === 0 ? (
                  <circle r={5} fill={run.color} stroke="#fff" strokeWidth={2} />
                ) : (
                  <rect
                    x={-5}
                    y={-5}
                    width={10}
                    height={10}
                    fill={run.color}
                    stroke="#fff"
                    strokeWidth={2}
                    transform="rotate(45)"
                  />
                )}
              </g>
            )),
          )}
        </svg>
      </div>
      <figcaption>
        <ul className="legend">
          {runs.map((run, r) => (
            <li key={run.label}>
              <span className={r ? 'mark diamond' : 'mark'} style={{ background: run.color }} />{' '}
              {run.label}
            </li>
          ))}
        </ul>
        <p className="readout" aria-live="polite">
          {at && over
            ? `${runs[over[0]]!.label}: ${numberText(at.peak_m3s)} m³/s, about once in ${numberText(at.return_period_years)} years`
            : 'Point at a mark to read it.'}
        </p>
      </figcaption>
    </figure>
  )
}
