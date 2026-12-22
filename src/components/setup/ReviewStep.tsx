import { OBJECTIVE_CHOICES, sumRuns } from '../../data/calibration'
import { periodText } from '../../data/dates'
import { stepName } from '../../data/inspection'
import {
  inWords,
  methodName,
  MODELS,
  SUGGESTED,
  type Check,
  type Search,
  type Setup,
  type StepId,
} from '../../data/setup'
import type { Basin } from '../../data/useBasins'

export function ReviewStep(props: {
  setup: Setup
  basin: Basin | undefined
  check: Check
  time: string
  busy: boolean
  error: string
  onGo: (step: StepId) => void
  onStart: () => void
}) {
  const { setup, basin, check, time, busy, error, onGo, onStart } = props
  const objective = OBJECTIVE_CHOICES.find((o) => o.key === setup.objective)
  return (
    <>
      <h2>Is this what you want to start?</h2>
      {check.options ? (
        <p className="in-words">{inWords(setup, check, objective?.formula ?? '')}</p>
      ) : (
        <>
          <p>These are still open. Start becomes available when they are done.</p>
          <ul className="missing">
            {check.missing.map(({ step, text }) => (
              <li key={text}>
                <button type="button" className="button small" onClick={() => onGo(step)}>
                  {text}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="table-wrap">
        <table className="review">
          <thead>
            <tr>
              <th scope="col">Setting</th>
              <th scope="col">Value</th>
              <th scope="col">Chosen by</th>
            </tr>
          </thead>
          <tbody>
            {reviewRows(setup, basin, check).map(([name, value, by]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{value ?? 'Not chosen yet'}</td>
                <td>{value === null ? '–' : by}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>
        <strong>Estimated time:</strong> {time} Other runs on your computer wait until it is
        finished. Leave the computer on.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <button
        type="button"
        className="button primary start-button"
        disabled={!check.options || busy}
        onClick={onStart}
      >
        {check.search.onlyTest ? 'Start the test of the parameters' : 'Start the calibration'}
      </button>
    </>
  )
}

type Row = [name: string, value: string | null, by: string]

/** Every setting that is sent, and who chose it. */
function reviewRows(setup: Setup, basin: Basin | undefined, check: Check): Row[] {
  const { search, periods, parameters, runs } = check
  const { calStart, calEnd, valStart, valEnd } = setup.dates
  const known = periods !== null && periods.complete && periods.errors.length === 0
  const by = (...keys: (keyof Search)[]) =>
    keys.every((key) => search[key] === SUGGESTED[key]) ? 'Suggested' : 'You'
  const active = parameters.filter((row) => row.on)
  const data = basin?.data
  return [
    ['Basin', basin?.path ?? null, 'You'],
    ...(basin?.suffix
      ? [['Second set of tables', `Names that end in ${basin.suffix}`, 'You'] as Row]
      : []),
    ['Model', MODELS.find((model) => model.distributed === setup.distributed)?.name ?? null, 'You'],
    ...(data ? [['Time step', stepName(data.stepHours), 'Your data'] as Row] : []),
    ['Compared with', 'Measured flow at the outlet of the basin', 'Fixed'],
    ['Warm-up', known && periods.warmup !== null ? `${periods.warmup} days` : null, 'You'],
    ['Calibration period', known ? periodText(calStart, calEnd) : null, 'You'],
    [
      'Validation period',
      setup.noValidation ? 'None' : known ? periodText(valStart, valEnd) : null,
      'You',
    ],
    [
      'Task',
      search.onlyTest ? 'Only test the parameters' : 'Test the parameters, then calibrate',
      by('onlyTest'),
    ],
    ...(search.onlyTest
      ? []
      : ([
          [
            'Minimised',
            OBJECTIVE_CHOICES.find((o) => o.key === setup.objective)?.name ?? null,
            'You',
          ],
          ['Search method', methodName(search.method), by('method')],
          ['Model runs for the search', search.budget, by('budget')],
        ] as Row[])),
    [
      'Parameters',
      active.map((row) => `${row.parameter.name}: ${row.lower} to ${row.upper}`).join('; ') || null,
      active.length && Object.keys(setup.parameters).length === 0 ? 'Suggested' : 'You',
    ],
    ['Size of the sensitivity analysis', search.trajectories, by('trajectories')],
    ['Random start number', search.seed, by('seed')],
    ['Model runs in total', runs && String(sumRuns(runs)), 'Counted'],
  ]
}
