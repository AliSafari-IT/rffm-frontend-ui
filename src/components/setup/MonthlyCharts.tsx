import { useId, useState, type PointerEvent } from 'react'
import type { MonthlyFlow } from '../../data/api'
import type { Finding, MonthlyValues, Table } from '../../data/inspection'
import { linePath, maxOf, niceTicks, timeTicks } from '../chartMath'

const W = 1000
const H = 100

const FLOW = { name: 'Measured flow', unit: 'm³/s', digits: 2 }
const CHARTS: { key: keyof MonthlyValues & Table; name: string; unit: string; digits: number }[] = [
  { key: 'precipitation', name: 'Rainfall', unit: 'mm per month', digits: 0 },
  { key: 'evaporation', name: 'Evaporation', unit: 'mm per month', digits: 0 },
  { key: 'flow', ...FLOW },
]

/** A part of the record, as shares of its whole length. */
export interface Band {
  name: string
  from: number
  to: number
  kind: 'warmup' | 'calibration' | 'validation'
}

/** Rainfall, evaporation and flow below each other, read at the same month. */
export function MonthlyCharts({
  values,
  findings,
}: {
  values: MonthlyValues
  findings: Finding[]
}) {
  const sliderId = useId()
  const [picked, setPicked] = useState<number | null>(null)
  const { months } = values
  const n = months.length
  const at = picked !== null && picked < n ? picked : null
  const shaded = findings.some((f) => f.start && f.table && f.table !== 'temperature')

  const onMove = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect()
    const month = Math.floor(((event.clientX - box.left) / box.width) * n)
    setPicked(Math.min(n - 1, Math.max(0, month)))
  }

  if (n === 0) return null
  return (
    <figure className="monthly">
      <p className="muted">
        Monthly values, {months[0]} to {months[n - 1]}.
        {shaded && ' Shaded months have something in the list below.'}
      </p>
      <div onPointerMove={onMove}>
        {CHARTS.map((chart) => (
          <Chart
            key={chart.key}
            name={chart.name}
            unit={chart.unit}
            digits={chart.digits}
            series={values[chart.key]}
            months={months}
            at={at}
            spans={findings.flatMap((f) =>
              f.table === chart.key ? (monthSpan(f, months) ?? []) : [],
            )}
          />
        ))}
        <Ticks months={months} />
      </div>
      <div className="day">
        <label htmlFor={sliderId}>Month</label>
        <input
          id={sliderId}
          type="range"
          min={0}
          max={n - 1}
          value={at ?? 0}
          aria-valuetext={[
            months[at ?? 0],
            ...CHARTS.map((c) => `${c.name} ${reading(values[c.key], at ?? 0, c.digits, c.unit)}`),
          ].join(', ')}
          onChange={(event) => setPicked(Number(event.target.value))}
        />
      </div>
    </figure>
  )
}

const reading = (series: (number | null)[] | null, i: number, digits: number, unit: string) => {
  const v = series?.[i] ?? null
  return v === null ? 'not complete' : `${v.toFixed(digits)} ${unit}`
}

/** The first and last month of a problem, as positions in the chart. */
function monthSpan(finding: Finding, months: string[]) {
  if (!finding.start) return null
  const from = finding.start.slice(0, 7)
  const to = (finding.end ?? finding.start).slice(0, 7)
  const inside = months.flatMap((m, i) => (m >= from && m <= to ? [i] : []))
  const first = inside[0]
  return first === undefined ? null : { first, count: inside.length }
}

/** The measured flow with the chosen periods behind it. */
export function FlowWithPeriods({ values, bands }: { values: MonthlyValues; bands: Band[] }) {
  const { flow, months } = values
  if (!flow || !months.length) return null
  return (
    <figure className="monthly">
      <Chart {...FLOW} series={flow} months={months} at={null} bands={bands} />
      <Ticks months={months} />
    </figure>
  )
}

/** Measured flow and that of the best run so far. */
export function FlowOfBestRun({ flow }: { flow: MonthlyFlow }) {
  const { months, observed_m3s: observed, simulated_m3s: simulated } = flow
  if (!months.length) return null
  return (
    <figure className="monthly tall">
      <ul className="legend">
        <li>
          <span className="swatch line-observed" /> Measured
        </li>
        <li>
          <span className="swatch line-simulated" /> Simulated, best run
        </li>
      </ul>
      <Chart
        {...FLOW}
        name="Flow"
        series={observed}
        simulated={simulated}
        months={months}
        at={null}
      />
      <Ticks months={months} />
    </figure>
  )
}

function Ticks({ months }: { months: string[] }) {
  return (
    <div className="monthly-ticks" aria-hidden="true">
      {timeTicks(months, 8).map(({ i, label }) => (
        <span key={i} style={{ left: `${(i / months.length) * 100}%` }}>
          {label}
        </span>
      ))}
    </div>
  )
}

function Chart(props: {
  name: string
  unit: string
  digits: number
  series: (number | null)[] | null
  /** A second line, in another colour. */
  simulated?: (number | null)[]
  months: string[]
  at: number | null
  spans?: { first: number; count: number }[]
  bands?: Band[]
}) {
  const { name, unit, digits, series, simulated, months, at, spans = [], bands = [] } = props
  const n = months.length
  if (!series) {
    return (
      <p>
        <strong>{name}</strong>{' '}
        <span className="muted">comes from grids and is not drawn here.</span>
      </p>
    )
  }
  const top = niceTicks(maxOf([series, simulated ?? []]), 2).at(-1) ?? 1
  const x = (i: number) => (i / n) * W
  const y = (v: number) => H - (v / top) * H
  return (
    <div className="monthly-chart">
      <div className="monthly-title">
        <strong>{name}</strong>
        <span>{at === null ? unit : `${months[at]}: ${reading(series, at, digits, unit)}`}</span>
      </div>
      <div className="monthly-plot">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-label={`${name} in ${unit}, highest month ${maxOf([series]).toFixed(digits)}`}
        >
          {bands.map((band) => (
            <rect
              key={band.kind}
              x={band.from * W}
              y={0}
              width={(band.to - band.from) * W}
              height={H}
              className={`band ${band.kind}`}
            />
          ))}
          {spans.map(({ first, count }, k) => (
            <rect
              key={k}
              x={x(first)}
              y={0}
              width={Math.max(3, x(count))}
              height={H}
              className="shade"
            />
          ))}
          {name === 'Rainfall' ? (
            series.map((v, i) =>
              v ? (
                <rect
                  key={i}
                  x={x(i + 0.1)}
                  y={y(v)}
                  width={x(0.8)}
                  height={H - y(v)}
                  className="rain"
                />
              ) : null,
            )
          ) : (
            <path d={linePath(series, (i) => x(i + 0.5), y)} className="line" />
          )}
          {simulated && (
            <path d={linePath(simulated, (i) => x(i + 0.5), y)} className="line simulated" />
          )}
          {at !== null && (
            <line x1={x(at + 0.5)} x2={x(at + 0.5)} y1={0} y2={H} className="cursor" />
          )}
        </svg>
        <span className="monthly-top" aria-hidden="true">
          {top}
        </span>
      </div>
    </div>
  )
}
