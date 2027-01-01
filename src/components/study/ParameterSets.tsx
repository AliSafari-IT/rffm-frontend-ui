import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { api } from '../../data/api'
import { readCalibration } from '../../data/calibration'
import { clockText, durationText } from '../../data/dates'
import {
  FEWEST_SETS,
  MOST_RUNS,
  MOST_SETS,
  rangeProblem,
  rangesOf,
  setsPage,
  type RangeRow,
} from '../../data/ensembles'
import { meaning, PARAMETERS } from '../../data/parameters'
import { isLog } from '../../data/ranges'
import { numberText, type Experiment } from '../../data/studies'
import { useAction } from '../../data/useAction'
import { ActionError } from '../ActionError'
import { RunStatusBadge } from '../RunStatusBadge'

/** Runs the experiment with other parameter values, to see how much the effects depend on them. */
export function ParameterSets(props: { experiment: Experiment; closed: boolean }) {
  const { experiment, closed } = props
  const [planning, setPlanning] = useState(false)
  const made = experiment.ensembles ?? []
  return (
    <>
      <p>
        Other parameter values often fit the measured flow as well, and can give another effect.
        Here your computer runs every model of this experiment with many sets of values.
      </p>
      {made.length > 0 && (
        <ul className="rows">
          {made.map(({ job, sets, created_at }) => (
            <li key={job.id}>
              <span>
                <Link to={setsPage(experiment.id, job.id)}>
                  {sets} parameter sets of {new Date(created_at).toLocaleString()}
                </Link>
                {job.error && <small className="error">{job.error}</small>}
              </span>
              <RunStatusBadge status={job.status} />
            </li>
          ))}
        </ul>
      )}
      {!closed &&
        (planning ? (
          <Ready experiment={experiment} />
        ) : (
          <button type="button" className="button" onClick={() => setPlanning(true)}>
            Plan runs with many parameter sets
          </button>
        ))}
    </>
  )
}

interface Known {
  rows: RangeRow[]
  calibrated: Record<string, number | null>
  /** Why the ranges of the calibration are not there. */
  problem?: string
}

const withoutCalibration = (problem?: string): Known => ({
  rows: PARAMETERS.map(({ name }) => ({
    name,
    use: false,
    lower: '',
    upper: '',
    logarithmic: isLog(name),
  })),
  calibrated: {},
  problem,
})

/** The form starts with the parameters and ranges of the calibration, if there is one. */
function Ready({ experiment }: { experiment: Experiment }) {
  const calibration = experiment.evidence?.job_id
  const [known, setKnown] = useState<Known | undefined>(
    calibration ? undefined : withoutCalibration(),
  )
  useEffect(() => {
    if (!calibration) return
    let left = false
    api
      .runResults(calibration)
      .then((data): Known => {
        const { parameters } = readCalibration(data)
        return {
          rows: parameters.map(({ name, lower, upper }) => ({
            name,
            use: true,
            lower: String(lower),
            upper: String(upper),
            logarithmic: isLog(name) && lower > 0,
          })),
          calibrated: Object.fromEntries(parameters.map((p) => [p.name, p.calibrated])),
        }
      })
      .catch((e: unknown) => withoutCalibration(e instanceof Error ? e.message : String(e)))
      .then((next) => {
        if (!left) setKnown(next)
      })
    return () => {
      left = true
    }
  }, [calibration])
  if (!known) return <p role="status">Loading the ranges of the calibration…</p>
  return <Form {...{ experiment, known }} />
}

/** How long the run of the baseline took, in seconds. */
function secondsOfOne({ members }: Experiment): number | undefined {
  const run = members[0]?.run
  if (run?.status !== 'succeeded' || !run.started_at || !run.finished_at) return undefined
  return (Date.parse(run.finished_at) - Date.parse(run.started_at)) / 1000
}

function Form({ experiment, known }: { experiment: Experiment; known: Known }) {
  const navigate = useNavigate()
  const { busy, error, problems, run } = useAction()
  const [rows, setRows] = useState(known.rows)
  const [sets, setSets] = useState('100')
  const [seed, setSeed] = useState('')
  const [warmup, setWarmup] = useState('365')
  const [month, setMonth] = useState('10')
  const [label, setLabel] = useState<'start' | 'end'>('start')
  const change = (name: string, next: Partial<RangeRow>) =>
    setRows(rows.map((row) => (row.name === name ? { ...row, ...next } : row)))
  const runs = Number(sets) * experiment.members.length
  const one = secondsOfOne(experiment)
  const wrong =
    rangeProblem(rows) ??
    (runs > MOST_RUNS
      ? `${runs} runs are too many. This experiment can have at most ${Math.floor(MOST_RUNS / experiment.members.length)} sets.`
      : undefined)
  const start = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const { job } = await api.startEnsemble(experiment.id, {
        sets: Number(sets),
        seed: seed === '' ? null : Number(seed),
        ranges: rangesOf(rows),
        warmup_days: Number(warmup),
        water_year_month: Number(month),
        time_label: label,
      })
      await navigate(setsPage(experiment.id, job.id))
    })
  }
  return (
    <form className="start-form sets-form" onSubmit={start}>
      {known.problem && (
        <p className="note">The ranges of the calibration cannot be shown. {known.problem}</p>
      )}
      <p>
        <strong>The answer depends on these ranges.</strong> Take values that you find believable
        for this basin.{' '}
        {experiment.evidence && !known.problem && 'They start as those of the calibration.'}
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Ranges">
        <table>
          <caption>The other parameters keep the value of the baseline</caption>
          <thead>
            <tr>
              <th scope="col">Parameter</th>
              <th scope="col">Lowest</th>
              <th scope="col">Highest</th>
              <th scope="col">Logarithmic</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ name, use, lower, upper, logarithmic }) => {
              const calibrated = known.calibrated[name]
              return (
                <tr key={name}>
                  <th scope="row">
                    <label className="switch">
                      <input
                        type="checkbox"
                        checked={use}
                        onChange={({ target }) => change(name, { use: target.checked })}
                      />{' '}
                      {name}
                    </label>
                    <br />
                    <small className="muted">
                      {meaning(name) && `${meaning(name)}.`}
                      {calibrated != null && ` Calibrated: ${numberText(calibrated)}.`}
                    </small>
                  </th>
                  {(['lower', 'upper'] as const).map((end) => (
                    <td key={end}>
                      <input
                        className="app-auth-input"
                        aria-label={`${end === 'lower' ? 'Lowest' : 'Highest'} ${name}`}
                        type="number"
                        step="any"
                        value={end === 'lower' ? lower : upper}
                        disabled={!use}
                        required={use}
                        onChange={({ target }) => change(name, { [end]: target.value })}
                      />
                    </td>
                  ))}
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`Logarithmic scale for ${name}`}
                      checked={logarithmic}
                      disabled={!use}
                      onChange={({ target }) => change(name, { logarithmic: target.checked })}
                    />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="fields">
        <label>
          Parameter sets
          <input
            className="app-auth-input"
            type="number"
            min={FEWEST_SETS}
            max={MOST_SETS}
            value={sets}
            onChange={({ target }) => setSets(target.value)}
            required
          />
        </label>
        <label>
          Days to leave out at the start of each run
          <input
            className="app-auth-input"
            type="number"
            min={0}
            max={36500}
            value={warmup}
            onChange={({ target }) => setWarmup(target.value)}
            required
          />
        </label>
      </div>
      <details>
        <summary>More settings</summary>
        <div className="fields">
          <label>
            A water year begins in month
            <input
              className="app-auth-input"
              type="number"
              min={1}
              max={12}
              value={month}
              onChange={({ target }) => setMonth(target.value)}
              required
            />
          </label>
          <label>
            A time in the weather tables is
            <select value={label} onChange={({ target }) => setLabel(target.value as typeof label)}>
              <option value="start">the start of its step</option>
              <option value="end">the end of its step</option>
            </select>
          </label>
          <label>
            Random start number
            <input
              className="app-auth-input"
              type="number"
              min={0}
              max={2147483647}
              value={seed}
              onChange={({ target }) => setSeed(target.value)}
              placeholder="chosen for you"
            />
            <small className="muted">The same number gives the same sets.</small>
          </label>
        </div>
      </details>
      <p role="status">
        {wrong ?? (
          <>
            {runs} runs on your computer: {sets} sets, each with {experiment.members.length} models.
            {one !== undefined &&
              ` One run took ${clockText(one)}, so this takes up to ${durationText(one * runs)}. With more than one worker in the settings of your runner it is faster.`}
          </>
        )}
      </p>
      <div>
        <button className="button primary" disabled={busy || wrong !== undefined}>
          Start {wrong === undefined && `${runs} runs`}
        </button>
      </div>
      <ActionError error={error} problems={problems} />
    </form>
  )
}
