import { useCallback, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { Connection } from '../components/Connection'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunFailure } from '../components/RunFailure'
import { RunStatusBadge } from '../components/RunStatusBadge'
import { EffectIntervals } from '../components/study/EffectIntervals'
import { SetsProgress } from '../components/study/SetsProgress'
import { api, ensembleFileUrl, isActive, type ModelRunDetail, type User } from '../data/api'
import {
  SET_MEASURES,
  type Ensemble,
  type EnsembleResult,
  type LowestScores,
  type SampledEffect,
  type SetMeasure,
} from '../data/ensembles'
import {
  BASIN_OUTLET,
  differenceText,
  numberText,
  percentText,
  pointTitle,
  type Experiment,
} from '../data/studies'
import { usePolling } from '../data/usePolling'

/** How much the effects of an experiment depend on the values of the parameters. */
export function ParameterSetsPage() {
  const { id = '', jobId = '' } = useParams()
  return (
    <ModelersOnly title="Many parameter sets">
      {(user) => <Opened key={jobId} {...{ id, jobId, user }} />}
    </ModelersOnly>
  )
}

interface Loaded {
  experiment: Experiment
  ensemble: Ensemble
  /** With the progress, while it runs or when it failed. */
  run?: ModelRunDetail
}

const going = ({ ensemble }: Loaded) => isActive(ensemble.job)

function Opened({ id, jobId, user }: { id: string; jobId: string; user: User }) {
  const [lowest, setLowest] = useState<LowestScores>({})
  const load = useCallback(async (): Promise<Loaded> => {
    const [experiment, ensemble] = await Promise.all([
      api.experiment(id),
      api.ensemble(id, jobId, lowest),
    ])
    const finished = ensemble.job.status === 'succeeded'
    return { experiment, ensemble, run: finished ? undefined : await api.run(jobId) }
  }, [id, jobId, lowest])
  const { data, error } = usePolling(load, going)
  if (!data) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  const { experiment, ensemble, run } = data
  const { result, plan } = ensemble
  return (
    <>
      <p>
        <Link to={`/experiments/${experiment.id}`}>{experiment.title}</Link>
      </p>
      <h2>{plan.sets} parameter sets</h2>
      <p>
        Every set ran with the baseline and with each alternative. An effect is the difference
        between the two <strong>with the same parameters</strong>.
      </p>
      <ActionError error={error} />
      {run && (
        <>
          <p role="status">
            <RunStatusBadge status={run.status} /> <Link to={`/runs/${run.id}`}>Run and log</Link>
          </p>
          <RunFailure run={run} />
          {isActive(run) && <Connection run={run} mine={run.owner_id === user.id} />}
          <SetsProgress run={run} />
        </>
      )}
      {result && (
        <>
          <Counted {...{ result, lowest, setLowest }} />
          {result.refused ? (
            <p className="note">
              <strong>There are no effects to show.</strong> {result.refused}.
            </p>
          ) : (
            <Effects {...{ experiment, ensemble, result }} />
          )}
          <section aria-labelledby="limits">
            <h2 id="limits">What this cannot tell</h2>
            <ul>
              {result.limitations.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          </section>
          <section aria-labelledby="files">
            <h2 id="files">Files</h2>
            <p>With the sets that count now.</p>
            <div className="actions">
              {(
                [
                  ['report.md', 'Report'],
                  ['effects.csv', 'Table of the effects'],
                  ['sets.csv', 'Table of all sets'],
                ] as const
              ).map(([name, text]) => (
                <a
                  key={name}
                  className="button"
                  href={ensembleFileUrl(id, jobId, name, lowest)}
                  download
                >
                  {text}
                </a>
              ))}
            </div>
          </section>
        </>
      )}
      <Plan plan={plan} />
    </>
  )
}

/** Which sets count, and the choice of the person about it. */
function Counted(props: {
  result: EnsembleResult
  lowest: LowestScores
  setLowest: (next: LowestScores) => void
}) {
  const { result, lowest, setLowest } = props
  const { scores } = result
  const [nse, setNse] = useState(lowest.min_nse === undefined ? '' : String(lowest.min_nse))
  const [kge, setKge] = useState(lowest.min_kge === undefined ? '' : String(lowest.min_kge))
  const choose = (event: FormEvent) => {
    event.preventDefault()
    setLowest({
      ...(nse !== '' && { min_nse: Number(nse) }),
      ...(kge !== '' && { min_kge: Number(kge) }),
    })
  }
  return (
    <section aria-labelledby="counted">
      <h2 id="counted">Which sets count</h2>
      <p role="status">
        <strong>
          {result.used} of {result.ran + result.failed} sets count.
        </strong>
        {result.left_out > 0 && ` ${result.left_out} fit the measured flow too badly.`}
        {result.failed > 0 && ` ${result.failed} failed: ${result.errors.join(' ')}`}
      </p>
      {scores && (
        <>
          <div className="table-wrap">
            <table>
              <caption>
                How well the baseline fits the measured flow at the outlet, all sets
              </caption>
              <thead>
                <tr>
                  <th scope="col">Score</th>
                  <th scope="col">Lowest 5 %</th>
                  <th scope="col">Median</th>
                  <th scope="col">Highest 5 %</th>
                  <th scope="col">Best</th>
                </tr>
              </thead>
              <tbody>
                {(
                  [
                    ['NSE', scores.nse, scores.highest_nse],
                    ['KGE', scores.kge, scores.highest_kge],
                  ] as const
                ).map(([name, { low, median, high }, best]) => (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    {[low, median, high, best].map((value, i) => (
                      <td key={i}>{scoreText(value)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <form className="start-form" onSubmit={choose}>
            <div className="fields">
              <label>
                Lowest NSE that counts
                <input
                  className="app-auth-input"
                  type="number"
                  step="any"
                  max={1}
                  value={nse}
                  onChange={({ target }) => setNse(target.value)}
                  placeholder="any"
                />
              </label>
              <label>
                Lowest KGE that counts
                <input
                  className="app-auth-input"
                  type="number"
                  step="any"
                  max={1}
                  value={kge}
                  onChange={({ target }) => setKge(target.value)}
                  placeholder="any"
                />
              </label>
            </div>
            <div>
              <button className="button">Use these sets</button>
            </div>
            <p className="muted">
              This is your choice, and the intervals depend on it. Write down why, before you look
              at the effects.
            </p>
          </form>
        </>
      )}
    </section>
  )
}

const scoreText = (value: number) => value.toFixed(2).replace('-', '−')
/** Percentages of a flow near zero say nothing. */
const TOO_MUCH = 1000
const shareText = (percent: number) =>
  percent > TOO_MUCH ? `over +${TOO_MUCH} %` : percentText(percent)
const three = (
  spread: { low: number; median: number; high: number },
  text: (value: number) => string,
) => (
  <>
    {text(spread.median)}
    <br />
    <small>
      {text(spread.low)} to {text(spread.high)}
    </small>
  </>
)

function Effects(props: { experiment: Experiment; ensemble: Ensemble; result: EnsembleResult }) {
  const { experiment, ensemble, result } = props
  const places = [...new Set(result.effects.map((row) => row.place))]
  const [place, setPlace] = useState(BASIN_OUTLET)
  const [measure, setMeasure] = useState<SetMeasure>('max_m3s')
  const here = result.effects.filter((row) => row.place === place)
  const measures = (Object.keys(SET_MEASURES) as SetMeasure[]).filter((each) =>
    here.some((row) => row.measure === each),
  )
  const rows = here.filter((row) => row.measure === measure)
  const inPercent = rows.every((row) => row.percent && row.percent.high <= TOO_MUCH)
  const titleOf = (row: SampledEffect) => ensemble.alternatives[row.position - 1] ?? ''
  const nameOf = (name: string) => {
    const point = experiment.points.find((each) => each.name === name)
    return pointTitle(point ?? { name, subbasin: null })
  }
  const uncontrolled = ensemble.alternatives.filter((_, i) => !result.controlled[i])
  return (
    <section aria-labelledby="effects">
      <h2 id="effects">Calculated effects</h2>
      {uncontrolled.length > 0 && (
        <p className="note">
          <strong>Not a controlled comparison: {uncontrolled.join(', ')}.</strong> Other files than
          planned differ from the baseline too.
        </p>
      )}
      <div className="start-form">
        <div className="fields">
          <label>
            Place
            <select value={place} onChange={({ target }) => setPlace(target.value)}>
              {places.map((name) => (
                <option key={name} value={name}>
                  {nameOf(name)}
                </option>
              ))}
            </select>
          </label>
          <label>
            Measure
            <select
              value={measure}
              onChange={({ target }) => setMeasure(target.value as SetMeasure)}
            >
              {measures.map((each) => (
                <option key={each} value={each}>
                  {SET_MEASURES[each]}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>
      {rows.length > 0 && (
        <EffectIntervals
          title={`${SET_MEASURES[measure]}: change of each alternative over ${result.used} parameter sets`}
          unit={inPercent ? '%' : 'm³/s'}
          rows={rows.map((row) => ({
            label: titleOf(row),
            ...((inPercent && row.percent) || row.difference),
          }))}
        />
      )}
      <div className="table-wrap" tabIndex={0} role="region" aria-label="All measures">
        <table>
          <caption>
            {nameOf(place)}: median over the sets, and below it where 90 in 100 sets lie
          </caption>
          <thead>
            <tr>
              <th scope="col">Alternative</th>
              <th scope="col">Measure</th>
              <th scope="col">Baseline, m³/s</th>
              <th scope="col">Change, m³/s</th>
              <th scope="col">Change, %</th>
              <th scope="col">Sets</th>
            </tr>
          </thead>
          <tbody>
            {[...here]
              .sort((a, b) => a.position - b.position)
              .map((row) => (
                <tr key={`${row.position} ${row.measure}`}>
                  <th scope="row">{titleOf(row)}</th>
                  <td>{SET_MEASURES[row.measure]}</td>
                  <td>{three(row.baseline, numberText)}</td>
                  <td>{three(row.difference, differenceText)}</td>
                  <td>{row.percent ? three(row.percent, shareText) : '–'}</td>
                  <td>
                    {row.higher}&nbsp;higher
                    <br />
                    {row.lower}&nbsp;lower
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>
      <h3>Which parameters matter for this?</h3>
      <p>
        From −1 to 1: how closely the change of “{SET_MEASURES[measure]}” follows each parameter
        over the sets.{' '}
        {result.correlation_limit !== null &&
          `Closer to 0 than ${numberText(result.correlation_limit)} can be chance, and is in brackets.`}
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Influence of parameters">
        <table>
          <caption>Rank correlation (Spearman) of each parameter with the change</caption>
          <thead>
            <tr>
              <th scope="col">Alternative</th>
              {rows[0]?.parameters.map(({ name }) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.position}>
                <th scope="row">{titleOf(row)}</th>
                {row.parameters.map(({ name, with_effect: value }) => (
                  <td key={name}>{influenceText(value, result.correlation_limit)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

function influenceText(value: number | null, limit: number | null): string {
  if (value === null) return '–'
  const text = scoreText(value)
  return limit !== null && Math.abs(value) < limit ? `(${text})` : text
}

function Plan({ plan }: { plan: Ensemble['plan'] }) {
  return (
    <section aria-labelledby="plan">
      <h2 id="plan">The plan</h2>
      <div className="table-wrap">
        <table>
          <caption>Ranges that you chose. Each part of a range is used equally often</caption>
          <thead>
            <tr>
              <th scope="col">Parameter</th>
              <th scope="col">Lowest</th>
              <th scope="col">Highest</th>
              <th scope="col">Scale</th>
            </tr>
          </thead>
          <tbody>
            {Object.entries(plan.ranges).map(
              ([name, range]) =>
                range && (
                  <tr key={name}>
                    <th scope="row">{name}</th>
                    <td>{numberText(range.lower)}</td>
                    <td>{numberText(range.upper)}</td>
                    <td>{range.logarithmic ? 'logarithmic' : 'linear'}</td>
                  </tr>
                ),
            )}
          </tbody>
        </table>
      </div>
      <p className="muted">
        Random start number {plan.seed}. The first {plan.warmup_days} days of every run are left
        out.
      </p>
    </section>
  )
}
