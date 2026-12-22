import { METHOD_CHOICES, methodsFor, sumRuns } from '../../data/calibration'
import { SUGGESTED, type Change, type Check, type Search, type Setup } from '../../data/setup'

export function SearchStep(props: {
  setup: Setup
  change: Change
  check: Check
  /** In words, or why it is not known. */
  time: string
}) {
  const { setup, change, check, time } = props
  const { search, runs } = check
  const active = check.parameters.filter((row) => row.on).length || 6
  const set = (choice: Partial<Search>) =>
    change((before) => ({ ...before, search: { ...before.search, ...choice } }))
  const possible = methodsFor(setup.objective ?? 'nse')
  const mark = (key: keyof Search, value: Search[keyof Search]) =>
    value === SUGGESTED[key] && <span className="suggested">Suggested</span>

  const number = (key: 'budget' | 'trajectories' | 'seed', label: string, help: string) => (
    <label>
      <span>
        {label} {mark(key, search[key])}
      </span>
      <input
        className="app-auth-input"
        inputMode="numeric"
        value={search[key]}
        aria-invalid={search.errors[key] ? true : undefined}
        aria-describedby={`help-${key}`}
        onChange={(event) => set({ [key]: event.target.value })}
      />
      <small id={`help-${key}`} className={search.errors[key] ? 'error' : undefined}>
        {search.errors[key] ?? help}
      </small>
    </label>
  )

  return (
    <>
      <fieldset className="options">
        <legend>What should your computer do?</legend>
        <div className="option-grid">
          {[
            {
              onlyTest: false,
              name: 'Test the parameters, then calibrate',
              use: 'First a sensitivity analysis, then the search for the best values.',
            },
            {
              onlyTest: true,
              name: 'Only test the parameters',
              use: 'Shows which parameters matter. No values are changed.',
            },
          ].map(({ onlyTest, name, use }) => (
            <label key={name} className="option">
              <input
                type="radio"
                name="task"
                checked={search.onlyTest === onlyTest}
                onChange={() => set({ onlyTest })}
              />
              <span>
                <strong>
                  {name} {mark('onlyTest', onlyTest)}
                </strong>
                <span>{use}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {!search.onlyTest && (
        <fieldset className="options">
          <legend>How should it search?</legend>
          <div className="option-grid">
            {METHOD_CHOICES.map(({ key, name, use }) => {
              const fits = possible.includes(key)
              return (
                <label key={key} className={fits ? 'option' : 'option off'}>
                  <input
                    type="radio"
                    name="method"
                    checked={search.method === key}
                    disabled={!fits}
                    onChange={() => set({ method: key })}
                  />
                  <span>
                    <strong>
                      {name} {mark('method', key)}
                    </strong>
                    <span>{fits ? use : 'Not possible with the objective you chose.'}</span>
                  </span>
                </label>
              )
            })}
          </div>
          {search.errors.method && (
            <p role="alert" className="error">
              {search.errors.method}
            </p>
          )}
        </fieldset>
      )}
      <div className="fields search-fields">
        {!search.onlyTest &&
          number(
            'budget',
            'Model runs for the search',
            `${search.fewest} to 5000. The search stops here.`,
          )}
        {number(
          'trajectories',
          'Size of the sensitivity analysis',
          `2 to 100. Costs ${(Number(search.trajectories) || 0) * (active + 1)} model runs.`,
        )}
        {number('seed', 'Random start number', 'The same number repeats the same search.')}
      </div>
      <p>
        The number of model runs at the same time is set on your computer, with <code>workers</code>{' '}
        in the settings file of the runner.
      </p>
      <h3>What the model runs are for</h3>
      {runs ? (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Step</th>
                <th scope="col" className="num">
                  Model runs
                </th>
              </tr>
            </thead>
            <tbody>
              {runs.map((step) => (
                <tr key={step.name}>
                  <th scope="row">{step.name}</th>
                  <td className="num">{step.runs}</td>
                </tr>
              ))}
              <tr className="total">
                <th scope="row">Total</th>
                <td className="num">{sumRuns(runs)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      ) : (
        <p className="muted">
          The runs can be counted when the model, what to minimise and the parameters are chosen.
        </p>
      )}
      <p>
        <strong>Estimated time:</strong> {time}
      </p>
    </>
  )
}
