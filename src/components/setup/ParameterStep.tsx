import type { InputParameter } from '../../data/inspection'
import type { Change, ParameterChoice, ParameterRow, Setup } from '../../data/setup'

export function ParameterStep(props: { setup: Setup; change: Change; rows: ParameterRow[] }) {
  const { setup, change, rows } = props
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
      <ParameterTable caption="The usual parameters" rows={usual} onChange={set} />
      <div className="row-actions">
        <button
          type="button"
          className="button small"
          disabled={Object.keys(setup.parameters).length === 0}
          onClick={() => change((before) => ({ ...before, parameters: {} }))}
        >
          Back to the suggested parameters and ranges
        </button>
        <span className="muted">Ranges from Safari and De Smedt (2015) and the model.</span>
      </div>
      {others.length > 0 && (
        <details open={others.some((row) => row.on) || undefined}>
          <summary>Other parameters, normally kept fixed</summary>
          <ParameterTable caption="Other parameters" rows={others} onChange={set} />
        </details>
      )}
    </>
  )
}

function ParameterTable(props: {
  caption: string
  rows: ParameterRow[]
  onChange: (name: string, choice: ParameterChoice) => void
}) {
  const { caption, rows, onChange } = props
  return (
    <ul className="parameters" aria-label={caption}>
      {rows.map(({ parameter, on, lower, upper, range, error }) => {
        const { name, meaning, unit, value, log } = parameter
        const errorId = `error-${name}`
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
              aria-describedby={error ? errorId : undefined}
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
                  {unit && unit !== '-' && ` (${unit})`}
                  {log && ', log scale'}
                </span>
              </span>
            </label>
            {field('Lowest', lower, 'lower')}
            {field('Highest', upper, 'upper')}
            <div className="parameter-now">
              <span>Now {value}</span>
              {on && range && !error && <RangeDot parameter={parameter} range={range} />}
            </div>
            {error && (
              <p id={errorId} className="error" role="alert">
                {error}
              </p>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function RangeDot({ parameter, range }: { parameter: InputParameter; range: [number, number] }) {
  const scale = parameter.log ? Math.log : (v: number) => v
  const share = (scale(parameter.value) - scale(range[0])) / (scale(range[1]) - scale(range[0]))
  return (
    <span
      className="range-dot"
      role="img"
      aria-label={`${parameter.value} between ${range[0]} and ${range[1]}`}
    >
      <span style={{ left: `${share * 100}%` }} />
    </span>
  )
}
