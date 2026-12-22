import {
  fewestRuns,
  METHODS,
  methodsFor,
  OBJECTIVES,
  type CalibrationChoice,
} from '../data/calibration'

export function CalibrationFields({
  choice,
  onChange,
}: {
  choice: CalibrationChoice
  onChange: (choice: CalibrationChoice) => void
}) {
  const set = (change: Partial<CalibrationChoice>) => {
    const next = { ...choice, ...change }
    // The other choice may have taken this method away.
    if (!methodsFor(next.objective).includes(next.method)) next.method = 'dds'
    onChange(next)
  }
  const calibrates = !choice.only_sensitivity
  const fewest = fewestRuns(choice.method, choice.objective)

  return (
    <>
      <label className="switch">
        <input
          type="checkbox"
          checked={choice.only_sensitivity}
          onChange={(e) => set({ only_sensitivity: e.target.checked })}
        />
        Sensitivity analysis only
      </label>
      <div className="fields">
        {calibrates && (
          <>
            <label>
              Objective: what makes a run better
              <select
                className="app-auth-input"
                value={choice.objective}
                onChange={(e) => set({ objective: e.target.value })}
              >
                {Object.entries(OBJECTIVES).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Number of model runs ({fewest} to 5000)
              <input
                className="app-auth-input"
                type="number"
                min={fewest}
                max={5000}
                value={choice.budget}
                onChange={(e) => set({ budget: e.target.value })}
                required
              />
            </label>
          </>
        )}
        <label>
          Ending of the validation tables, if any
          <input
            className="app-auth-input"
            value={choice.validation_suffix}
            onChange={(e) => set({ validation_suffix: e.target.value.trim() })}
            maxLength={20}
            pattern="[A-Za-z0-9_\-]+"
            title="Letters, digits, _ and -"
            placeholder="_2 for P_2.txt and Q_2.txt"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        </label>
      </div>
      <details
        // A wrong value in a closed part would stop the form without a visible reason.
        onInvalidCapture={(e) => {
          e.currentTarget.open = true
        }}
      >
        <summary>More options</summary>
        <div className="fields">
          {calibrates && (
            <label>
              Method
              <select
                className="app-auth-input"
                value={choice.method}
                onChange={(e) => set({ method: e.target.value })}
              >
                {methodsFor(choice.objective).map((key) => (
                  <option key={key} value={key}>
                    {METHODS[key]}
                  </option>
                ))}
              </select>
            </label>
          )}
          <label>
            Size of the sensitivity analysis (2 to 100)
            <input
              className="app-auth-input"
              type="number"
              min={2}
              max={100}
              value={choice.trajectories}
              onChange={(e) => set({ trajectories: e.target.value })}
              required
            />
          </label>
          <label>
            Warm-up days that do not count (0 to 3650)
            <input
              className="app-auth-input"
              type="number"
              min={0}
              max={3650}
              value={choice.warmup_days}
              onChange={(e) => set({ warmup_days: e.target.value })}
              required
            />
          </label>
        </div>
        <label className="switch">
          <input
            type="checkbox"
            checked={choice.distributed}
            onChange={(e) => set({ distributed: e.target.checked })}
          />
          Also check with the fully distributed model (slow)
        </label>
      </details>
    </>
  )
}
