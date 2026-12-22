import { addDays, dayText, isDay, periodText } from '../../data/dates'
import type { Inspection } from '../../data/inspection'
import { periodPresets, type Change, type Periods, type Setup } from '../../data/setup'
import { FlowWithPeriods, type Band } from './MonthlyCharts'

const FIELDS = [
  ['calStart', 'Calibration starts'],
  ['calEnd', 'Calibration ends'],
  ['valStart', 'Validation starts'],
  ['valEnd', 'Validation ends'],
] as const

export function PeriodStep(props: {
  setup: Setup
  change: Change
  data: Inspection | undefined
  periods: Periods | null
}) {
  const { setup, change, data, periods } = props
  if (!data?.start || !data.end || !periods) {
    return <p>The periods can be chosen when the input data of a basin are checked.</p>
  }
  const { start, end } = data
  const bands = periodBands(setup, start, end)
  const fields = setup.noValidation ? FIELDS.slice(0, 2) : FIELDS
  return (
    <>
      <h2>Which years does the model learn from, and which test it?</h2>
      <p className="prose-width">
        The warm-up fills the soil and the groundwater and is not scored. The calibration years are
        used to find the parameter values. The validation years are kept apart, and show if those
        values also work on flows that the search never saw.
      </p>
      <p>The data run from {periodText(start, end)}.</p>
      <div className="row-actions">
        {periodPresets(data).map(({ label, dates }) => (
          <button
            key={label}
            type="button"
            className="button small"
            onClick={() => change((before) => ({ ...before, dates, noValidation: false }))}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="fields period-fields">
        {fields.map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              className="app-auth-input"
              type="date"
              min={start}
              max={end}
              value={setup.dates[key]}
              onChange={({ target }) =>
                change((before) => ({ ...before, dates: { ...before.dates, [key]: target.value } }))
              }
            />
          </label>
        ))}
      </div>
      <label className="switch">
        <input
          type="checkbox"
          checked={setup.noValidation}
          onChange={({ target }) =>
            change((before) => ({ ...before, noValidation: target.checked }))
          }
        />
        Use no validation years
      </label>
      {bands.length > 0 && (
        <>
          <div className="timeline" aria-hidden="true">
            {bands.map((band) => (
              <span
                key={band.kind}
                className={`band ${band.kind}`}
                style={{
                  left: `${band.from * 100}%`,
                  width: `${(band.to - band.from) * 100}%`,
                }}
              />
            ))}
          </div>
          <ul className="legend">
            {bands.map((band) => (
              <li key={band.kind}>
                <span className={`swatch band ${band.kind}`} /> <strong>{band.name}</strong>{' '}
                {band.text}
              </li>
            ))}
          </ul>
          {data.monthly && <FlowWithPeriods values={data.monthly} bands={bands} />}
        </>
      )}
      <div role="status">
        {periods.errors.map((text) => (
          <p key={text} className="error">
            <strong>{text}</strong>
          </p>
        ))}
        {periods.notes.map((text) => (
          <p key={text} className="open">
            <strong>{text}</strong>
          </p>
        ))}
        {periods.complete && !periods.errors.length && !periods.notes.length && (
          <p className="done">
            <strong>These periods fit together.</strong>
          </p>
        )}
      </div>
    </>
  )
}

/** Months count equally in the charts, so the bands do too. */
function periodBands(setup: Setup, start: string, end: string): (Band & { text: string })[] {
  const month = (day: string) => Number(day.slice(0, 4)) * 12 + Number(day.slice(5, 7)) - 1
  const first = month(start)
  const n = month(end) - first + 1
  const at = (day: string) => {
    const share = (month(day) - first + (Number(day.slice(8, 10)) - 1) / 31) / n
    return Math.min(1, Math.max(0, share))
  }
  const band = (name: string, kind: Band['kind'], from: string, to: string) =>
    isDay(from) && isDay(to) && from <= to
      ? [{ name, kind, from: at(from), to: at(addDays(to, 1)), text: periodText(from, to) }]
      : []
  const { calStart, calEnd, valStart, valEnd } = setup.dates
  const validates = !setup.noValidation
  const firstScored = [calStart, ...(validates ? [valStart] : [])].filter(isDay).sort()[0]
  return [
    ...(firstScored && firstScored > start
      ? band('Warm-up', 'warmup', start, addDays(firstScored, -1)).map((b) => ({
          ...b,
          text: `until ${dayText(addDays(firstScored, -1))}`,
        }))
      : []),
    ...band('Calibration', 'calibration', calStart, calEnd),
    ...(validates ? band('Validation', 'validation', valStart, valEnd) : []),
  ]
}
