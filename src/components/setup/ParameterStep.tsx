import { stepName, unitPerStep } from '../../data/inspection'
import type { Change, ParameterChoice, ParameterRow, Setup } from '../../data/setup'
import { RangeDot } from '../RangeDot'

export function ParameterStep(props: {
  setup: Setup
  change: Change
  rows: ParameterRow[]
  stepHours: number
}) {
  const { setup, change, rows, stepHours } = props
  if (rows.length === 0) {
    return <p>The parameters appear when the input data of a basin are checked.</p>
  }
  const set = (name: string, choice: ParameterChoice) =>
    change((before) => ({
      ...before,
      parameters: { ...before.parameters, [name]: { ...before.parameters[name], ...choice } },
    }))
  const usual = rows.filter((row) => row.parameter.calibrated)
  const others = rows.filter((row) => !row.parameter.calibrated)
  return (
    <>
      <h2>Which parameters may change, and how far?</h2>
      <p className="prose-width">
        Ticked parameters are searched between the lowest and the highest value. The others keep
        their present value, from the settings file of the basin. The dot shows where the present
        value lies in the range.
      </p>
      <StepNote rows={usual} stepHours={stepHours} />
      <ParameterTable
        caption="The usual parameters"
        rows={usual}
        stepHours={stepHours}
        onChange={set}
      />
      <div className="row-actions">
        <button
          type="button"
          className="button small"
          disabled={Object.keys(setup.parameters).length === 0}
          onClick={() => change((before) => ({ ...before, parameters: {} }))}
        >
          Back to the suggested parameters and ranges
        </button>
      </div>
      <Sources rows={usual} />
      {others.length > 0 && (
        <details open={others.some((row) => row.on) || undefined}>
          <summary>Other parameters, normally kept fixed</summary>
          <ParameterTable
            caption="Other parameters"
            rows={others}
            stepHours={stepHours}
            onChange={set}
          />
        </details>
      )}
    </>
  )
}

/** Which time step the suggested ranges are for. */
function StepNote({ rows, stepHours }: { rows: ParameterRow[]; stepHours: number }) {
  const step = `This basin has a time step of ${stepName(stepHours)}.`
  let ranges =
    'Published ranges exist only for hourly and daily models, so look at these with care.'
  if (!rows.some((row) => row.parameter.rangeSource)) {
    ranges =
      'These ranges come from an older version of RFFM and do not follow the time step. Update RFFM on your computer, then check the input data again.'
  } else if (stepHours === 24 || stepHours === 1) {
    ranges = `The suggested ranges are for ${stepHours === 24 ? 'daily' : 'hourly'} models.`
  }
  return (
    <p className="prose-width">
      <strong>{step}</strong> {ranges}
    </p>
  )
}

function Sources({ rows }: { rows: ParameterRow[] }) {
  const sources = new Map<string, string[]>()
  for (const { parameter } of rows) {
    const { name, rangeSource } = parameter
    if (rangeSource) sources.set(rangeSource, [...(sources.get(rangeSource) ?? []), name])
  }
  if (sources.size === 0) return null
  return (
    <details>
      <summary>Where the suggested ranges come from</summary>
      <ul>
        {[...sources].map(([source, names]) => (
          <li key={source}>
            <strong>{names.join(', ')}:</strong> {source}
          </li>
        ))}
      </ul>
    </details>
  )
}

function ParameterTable(props: {
  caption: string
  rows: ParameterRow[]
  stepHours: number
  onChange: (name: string, choice: ParameterChoice) => void
}) {
  const { caption, rows, stepHours, onChange } = props
  return (
    <ul className="parameters" aria-label={caption}>
      {rows.map(({ parameter, on, lower, upper, range, error, changed, beyond }) => {
        const { name, meaning, unit, value, log } = parameter
        const noteId = `range-note-${name}`
        const field = (label: string, text: string, key: 'lower' | 'upper') => (
          <label className="parameter-field">
            <span>
              {label}
              <span className="sr-only"> {name}</span>
            </span>
            <input
              className="app-auth-input"
              inputMode="decimal"
              value={text}
              disabled={!on}
              aria-invalid={error ? true : undefined}
              aria-describedby={error || beyond ? noteId : undefined}
              onChange={(event) => onChange(name, { [key]: event.target.value })}
            />
          </label>
        )
        return (
          <li key={name}>
            <label className="switch">
              <input
                type="checkbox"
                checked={on}
                onChange={(event) => onChange(name, { on: event.target.checked })}
              />
              <span>
                <strong>{name}</strong>
                <span className="meaning">
                  {meaning}
                  {unit && unit !== '-' && ` (${unitPerStep(unit, stepHours)})`}
                  {log && ', log scale'}
                </span>
              </span>
            </label>
            {field('Lowest', lower, 'lower')}
            {field('Highest', upper, 'upper')}
            <div className="parameter-now">
              <span>Now {Number(value.toPrecision(4))}</span>
              {on && range && !error && <RangeDot value={value} range={range} log={log} />}
            </div>
            {error && (
              <p id={noteId} className="error" role="alert">
                {error}
              </p>
            )}
            {on && changed && !beyond && (
              <p className="suggestion muted">
                Suggested: {parameter.lower} to {parameter.upper}
              </p>
            )}
            {beyond && (
              <p id={noteId} className="beyond" role="status">
                {beyond}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}
