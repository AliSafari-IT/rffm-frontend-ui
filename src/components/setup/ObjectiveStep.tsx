import { OBJECTIVE_CHOICES } from '../../data/calibration'
import type { Change, Setup } from '../../data/setup'

export function ObjectiveStep(props: { setup: Setup; change: Change; needed: boolean }) {
  const { setup, change, needed } = props
  const chosen = OBJECTIVE_CHOICES.find((o) => o.key === setup.objective)
  return (
    <>
      {!needed && (
        <p className="note">
          You chose to only test the parameters, so nothing is minimised and this choice is not
          used.
        </p>
      )}
      <fieldset className="options">
        <legend>What should the search make as small as possible?</legend>
        <p className="prose-width">
          After every model run, simulated and measured flow are turned into one number. The search
          keeps the parameter values that make it smallest, so this choice decides which flows
          matter most.
        </p>
        <div className="option-grid">
          {OBJECTIVE_CHOICES.map(({ key, name, formula, use }) => (
            <label key={key} className="option">
              <input
                type="radio"
                name="objective"
                checked={setup.objective === key}
                onChange={() => change((before) => ({ ...before, objective: key }))}
              />
              <span>
                <strong>{name}</strong>
                <span className="formula">{formula}</span>
                <span>{use}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div role="status">
        {chosen && (
          <p className="note">
            <strong>What {chosen.name} looks at.</strong> {chosen.looksAt}
          </p>
        )}
      </div>
    </>
  )
}
