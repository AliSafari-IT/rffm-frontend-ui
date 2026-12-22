import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../data/api'
import { readCalibration, type CalibrationResults, type Measures } from '../data/calibration'
import { PARAMETERS } from '../data/parameters'
import type { Variant } from '../data/sampleRuns'
import { amClass, fixed } from '../data/scores'
import { Hydrograph, type Line } from './Hydrograph'

const MODELS: Record<Variant, string> = {
  semi: 'Semi-distributed model',
  distributed: 'Fully distributed model',
}

const MEASURES: { key: keyof Measures; label: string }[] = [
  { key: 'nse', label: 'NSE' },
  { key: 'nse_high', label: 'NSE for high flows' },
  { key: 'log_nse', label: 'NSE for low flows' },
  { key: 'kge', label: 'KGE' },
  { key: 'pbias', label: 'Volume bias (%)' },
]

const meaning = (name: string) => PARAMETERS.find((p) => p.name === name)?.meaning
const short = (value: number) => String(Number(value.toPrecision(3)))

/** Loads the result of a finished calibration and shows it. */
export function CalibrationResult({ id }: { id: string }) {
  const [answer, setAnswer] = useState<{ results?: CalibrationResults; error?: string }>({})

  useEffect(() => {
    let left = false
    api
      .runResults(id)
      .then((data) => ({ results: readCalibration(data) }))
      .catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e) }))
      .then((next) => {
        if (!left) setAnswer(next)
      })
    return () => {
      left = true
    }
  }, [id])

  if (answer.error) {
    return (
      <p role="alert" className="error">
        {answer.error}
      </p>
    )
  }
  return answer.results ? (
    <Result data={answer.results} />
  ) : (
    <p role="status">Loading the results…</p>
  )
}

function Result({ data }: { data: CalibrationResults }) {
  const { results, periods, calibrated } = data
  // Reference and calibrated run of each model.
  const pairs = [...new Set(data.runs.map((r) => r.model))].map((model) => ({
    model,
    before: data.runs.find((r) => r.model === model && r.name === 'reference'),
    after: data.runs.find((r) => r.model === model && r.name === 'calibrated'),
  }))
  const lines = useMemo(() => {
    const out: Line[] = results.runs.map((r) => ({
      id: r.id,
      label: calibrated ? 'Calibrated' : 'Simulated',
      values: r.series.q,
      color: '#0b6e99',
    }))
    if (results.observed) {
      out.unshift({
        id: 'observed',
        label: 'Observed',
        values: results.observed,
        color: '#17212b',
      })
    }
    return out
  }, [results, calibrated])
  const names = [
    { key: 'calibration', label: 'Calibration period', dates: periods.calibration },
    { key: 'validation', label: 'Validation period', dates: periods.validation },
  ] as const

  return (
    <>
      <h2>Aggregated measure (AM)</h2>
      {pairs.map(({ model, before, after }) => (
        <section key={model} aria-label={`AM, ${MODELS[model].toLowerCase()}`}>
          {pairs.length > 1 && <h3>{MODELS[model]}</h3>}
          <div className="cards">
            {names.map(
              ({ key, label, dates }) =>
                dates && (
                  <AmCard
                    key={key}
                    title={label}
                    dates={dates}
                    before={before?.[key]?.am ?? null}
                    after={after?.[key]?.am ?? null}
                    calibrated={calibrated}
                  />
                ),
            )}
          </div>
        </section>
      ))}
      <p className="muted">
        1 is a perfect fit. Above 0.70 is very good, and above 0.85 excellent.
      </p>

      {data.folder && calibrated && <SettingsFile path={`${data.folder}/calibrated.json`} />}

      <h2>Hydrograph</h2>
      <Hydrograph
        time={results.time}
        rain={results.rain_mm}
        lines={lines}
        stepName={results.basin.dt_hours === 24 ? 'Day' : 'Time'}
        title={`Rainfall and discharge at the outlet, ${
          calibrated ? 'with the calibrated values' : 'with the values before a calibration'
        }`}
      />

      <h2>Parameters</h2>
      <div className="table-wrap results">
        <table>
          <thead>
            <tr>
              <th scope="col">Parameter</th>
              <th scope="col" className="num">
                {calibrated ? 'Before' : 'Value'}
              </th>
              {calibrated && (
                <th scope="col" className="num">
                  After
                </th>
              )}
              <th scope="col" className="num">
                Range
              </th>
            </tr>
          </thead>
          <tbody>
            {data.parameters.map((p) => (
              <tr key={p.name}>
                <th scope="row">
                  <code>{p.name}</code>
                  <small className="meaning">{meaning(p.name)}</small>
                </th>
                <td className="num">{short(p.reference)}</td>
                {calibrated && (
                  <td className="num">
                    <strong>{p.calibrated === null ? '–' : short(p.calibrated)}</strong>
                  </td>
                )}
                <td className="num">
                  {short(p.lower)} – {short(p.upper)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Sensitivity data={data.sensitivity} />

      <h2>Other measures</h2>
      {pairs.map(({ model, before, after }) => (
        <div className="table-wrap results" key={model}>
          <table>
            {pairs.length > 1 && <caption>{MODELS[model]}</caption>}
            <thead>
              <tr>
                <td />
                {names.map(
                  ({ key, label, dates }) =>
                    dates && (
                      <th key={key} scope="colgroup" colSpan={calibrated ? 2 : 1} className="num">
                        {label}
                      </th>
                    ),
                )}
              </tr>
              {calibrated && (
                <tr>
                  <th scope="col">Measure</th>
                  {names.map(
                    ({ key, dates }) =>
                      dates &&
                      ['Before', 'After'].map((when) => (
                        <th key={key + when} scope="col" className="num">
                          {when}
                        </th>
                      )),
                  )}
                </tr>
              )}
            </thead>
            <tbody>
              {MEASURES.map((m) => (
                <tr key={m.key}>
                  <th scope="row">{m.label}</th>
                  {names.map(
                    ({ key, dates }) =>
                      dates &&
                      (calibrated ? [before, after] : [before]).map((run, i) => (
                        <td key={key + String(i)} className="num">
                          {fixed(run?.[key]?.[m.key] ?? null, m.key === 'pbias' ? 1 : 2)}
                        </td>
                      )),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <p className="muted">
        For NSE and KGE, 1 is perfect. A volume bias above 0 means too much simulated water.
      </p>
    </>
  )
}

function AmCard(props: {
  title: string
  dates: [string, string]
  before: number | null
  after: number | null
  calibrated: boolean
}) {
  const { before, after, calibrated } = props
  const now = calibrated ? after : before
  return (
    <div className="card">
      <p className="am-value">
        <span>{props.title}</span>
        <strong>{fixed(now, 2)}</strong>
        {now !== null && <em>{amClass(now)}</em>}
      </p>
      {calibrated && <p>Before the calibration: {fixed(before, 2)}</p>}
      <p className="muted">
        {props.dates[0]} to {props.dates[1]}
      </p>
    </div>
  )
}

function SettingsFile({ path }: { path: string }) {
  return (
    <div className="note">
      <p>The calibrated settings file is on your computer, in the runner's folder:</p>
      <code className="token">{path}</code>
      <p>
        <Link to={`/runs?settings=${encodeURIComponent(path)}`}>Start a model run with it</Link>
      </p>
    </div>
  )
}

function Sensitivity({ data }: { data: CalibrationResults['sensitivity'] }) {
  const largest = Math.max(...data.map((p) => p.effect ?? 0), 0)
  return (
    <>
      <h2>Sensitivity</h2>
      <p>
        How much AM changes, on average, when a parameter moves through its range. The most
        important parameter is first.
      </p>
      <ol className="ranking">
        {data.map((p) => (
          <li key={p.name}>
            <span>
              <code>{p.name}</code>
              <small className="meaning">{meaning(p.name)}</small>
            </span>
            <span className="bar" aria-hidden="true">
              <span style={{ width: `${largest ? ((p.effect ?? 0) / largest) * 100 : 0}%` }} />
            </span>
            <span className="num">{p.effect === null ? '–' : short(p.effect)}</span>
          </li>
        ))}
      </ol>
    </>
  )
}
