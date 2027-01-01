import { useCallback, useState } from 'react'
import { Link, useParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { ModelersOnly } from '../components/ModelersOnly'
import { Crossing } from '../components/study/Crossing'
import { ALTERNATIVE_COLOR, BASELINE_COLOR, FlowOfRuns } from '../components/study/FlowOfRuns'
import { Notes } from '../components/study/Notes'
import { ReturnPeriods } from '../components/study/ReturnPeriods'
import { Steadiness } from '../components/study/Steadiness'
import { Validation } from '../components/study/Validation'
import { analysisFileUrl, api } from '../data/api'
import { STATUS_TEXTS, statusOf } from '../data/measured'
import {
  differenceText,
  momentText,
  numberText,
  percentText,
  pointTitle,
  shiftText,
  type Analysis,
  type Change,
  type Experiment,
  type PointComparison,
} from '../data/studies'
import { once, usePolling } from '../data/usePolling'
import { EvidenceTable } from './ExperimentPage'

const FEW = 10
/** With fewer years, a return period says nothing. */
const ENOUGH_YEARS = 5

/** One comparison of the runs of an experiment. The calculated part never changes. */
export function AnalysisPage() {
  const { id = '' } = useParams()
  return <ModelersOnly title="Comparison">{() => <Opened key={id} id={id} />}</ModelersOnly>
}

function Opened({ id }: { id: string }) {
  const load = useCallback(async () => {
    const analysis = await api.analysis(id)
    const experiment = await api.experiment(analysis.experiment_id)
    return { analysis, experiment, study: await api.study(experiment.study_id) }
  }, [id])
  const { data, error, reload } = usePolling(load, once)
  const [place, setPlace] = useState(0)
  if (!data) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  const { analysis, experiment, study } = data
  const point = analysis.points[place] ?? analysis.points[0]
  const notes = study.notes.filter(
    (note) => note.experiment_id === null || note.experiment_id === experiment.id,
  )
  const shared = { studyId: study.id, notes, experimentId: experiment.id, reload }
  return (
    <>
      <p>
        <Link to={`/experiments/${experiment.id}`}>{experiment.title}</Link>
      </p>
      <h2>Comparison of {new Date(analysis.created_at).toLocaleString()}</h2>
      <p className="lead lines">{study.question}</p>
      <ActionError error={error} />

      <section aria-labelledby="control">
        <h2 id="control">Is it a fair comparison?</h2>
        {(analysis.missing ?? []).map(({ scenario_id: scenario, title }) => (
          <p key={scenario} className="note">
            <strong>{title} is not in this comparison:</strong> it had no finished run.
          </p>
        ))}
        <Controlled {...{ analysis, experiment }} />
      </section>

      {analysis.validation && analysis.validation.length > 0 && (
        <section aria-labelledby="measured">
          <h2 id="measured">How well does the baseline follow measured flow?</h2>
          <Validation places={analysis.validation} />
        </section>
      )}

      <section aria-labelledby="results">
        <h2 id="results">Calculated results</h2>
        <p className="muted">
          From the runs of the model, by fixed rules. The first {analysis.settings.warmup_days} days
          are left out.
        </p>
        <div className="start-form">
          <label>
            Place
            <select value={place} onChange={({ target }) => setPlace(Number(target.value))}>
              {analysis.points.map((each, i) => (
                <option key={each.name} value={i}>
                  {pointTitle(each)}
                </option>
              ))}
            </select>
          </label>
        </div>
        {point && <Place key={point.name} {...{ analysis, point }} />}
        <h3>All places</h3>
        <AllPlaces analysis={analysis} />
        {analysis.draws?.map((group) => (
          <DrawsTable key={group.positions.join()} {...{ analysis, group }} />
        ))}
      </section>

      <section aria-labelledby="hypotheses">
        <h2 id="hypotheses">Your hypotheses and assumptions</h2>
        <Notes {...shared} kinds={['hypothesis', 'assumption']} closed />
      </section>

      <section aria-labelledby="interpretation">
        <h2 id="interpretation">Your interpretation</h2>
        <p className="muted">
          What you conclude is yours. The website does not judge hypotheses, and marks this part as
          written by a person in the report.
        </p>
        <Notes {...shared} kinds={['interpretation', 'limitation']} closed={study.archived} />
      </section>

      <section aria-labelledby="limits">
        <h2 id="limits">What limits these results</h2>
        <ul>
          {analysis.limitations.map((text) => (
            <li key={text}>{text}</li>
          ))}
        </ul>
        <h3>Evidence for the baseline</h3>
        {analysis.evidence_fits === false && (
          <p className="note">
            <strong>The scores are of other parameter values.</strong> The baseline that ran does
            not have the values of this calibration.
          </p>
        )}
        <EvidenceTable evidence={experiment.evidence} />
      </section>

      <section aria-labelledby="files">
        <h2 id="files">Report and data</h2>
        <ul>
          {FILES.map(([name, about]) => (
            <li key={name}>
              <a href={analysisFileUrl(id, name)} download={name}>
                {name}
              </a>
              : {about}
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}

type Group = NonNullable<Analysis['draws']>[number]
const SPREADS = [
  ['peak_percent_median', 'Flood peak, median change'],
  ['max_percent', 'Highest flow'],
  ['volume_percent', 'Volume'],
] as const

/** How far alternatives are apart that differ only in which cells were drawn. */
function DrawsTable({ analysis, group }: { analysis: Analysis; group: Group }) {
  const titles = group.positions.map((i) => analysis.runs[i]?.title).join(', ')
  return (
    <>
      <h3>How much the place of the change matters</h3>
      <p>
        {titles}: the same amount of change, in {group.positions.length} random sets of cells. This
        range is not a confidence interval, and says nothing about the uncertainty of the model.
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={`Range of ${titles}`}>
        <table>
          <caption>Change from the baseline over {group.positions.length} draws</caption>
          <thead>
            <tr>
              <th scope="col">Place</th>
              <th scope="col">Measure</th>
              <th scope="col">Lowest</th>
              <th scope="col">Median</th>
              <th scope="col">Highest</th>
            </tr>
          </thead>
          <tbody>
            {group.points.flatMap((point) =>
              SPREADS.map(([key, label]) => {
                const spread = point[key]
                const place = analysis.points.find(({ name }) => name === point.name)
                return (
                  <tr key={`${point.name} ${key}`}>
                    <th scope="row">{place ? pointTitle(place) : point.name}</th>
                    <td>{label}</td>
                    {(['lowest', 'median', 'highest'] as const).map((each) => (
                      <td key={each}>{spread ? percentText(spread[each]) : 'unknown'}</td>
                    ))}
                  </tr>
                )
              }),
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

const FILES = [
  ['report.md', 'the question, the plan, the results and your statements, each in its own part'],
  ['manifest.json', 'everything to repeat it: settings, versions and SHA-256 of every input file'],
  ['period.csv', 'the whole period, per place and run'],
  ['floods.csv', 'every flood, per place and run'],
  ['annual-maxima.csv', 'the highest flow and the volume of each water year'],
  ['interaction.csv', 'the effects of land cover and weather, each alone and both'],
  ['statistics.csv', 'the tests over years and floods'],
  ['validation.csv', 'the scores of the baseline against measured flow'],
  ['validation-floods.csv', 'every flood, measured and calculated'],
] as const

const CHECK_TEXTS: Record<string, string> = {
  inputs_known: 'The runs tell which files they read',
  only_land_cover_differs: 'Only maps of the land cover differ',
  only_planned_inputs_differ: 'Only files of the planned change differ',
  land_cover_as_planned: 'The maps of the land cover are the planned ones',
  weather_as_planned: 'The tables of the weather are the planned ones',
  same_settings: 'Model and parameters are the same',
  same_time: 'The time steps are the same',
}

/** What differs from the baseline on purpose. */
function plannedChange(experiment: Experiment, scenarioId?: string): string {
  const member = experiment.members.find((each) => each.scenario_id === scenarioId)
  return member?.climate ? (member.land_cover ? 'land cover and weather' : 'weather') : 'land cover'
}

function Controlled({ analysis, experiment }: { analysis: Analysis; experiment: Experiment }) {
  const about = analysis.controlled.map((each) => ({
    ...each,
    what: plannedChange(experiment, analysis.runs[each.position]?.scenario_id),
    all: [...each.checks, ...(each.weather_checks ?? [])],
  }))
  return about.map(({ position, controlled, what, all }) => (
    <div key={position} className={controlled ? 'fair' : 'note'}>
      <p>
        <strong>
          {analysis.runs[position]?.title}:{' '}
          {controlled
            ? `yes, nothing but the planned ${what} differs.`
            : controlled === false
              ? 'no, something else differs too.'
              : 'this cannot be told.'}
        </strong>
        {controlled === false && ` The differences below cannot be ascribed to the ${what}.`}
      </p>
      <details open={!controlled}>
        <summary>What was checked</summary>
        <ul>
          {all.map(({ name, passed, detail }) => (
            <li key={name}>
              <strong>{passed ? 'Yes' : passed === false ? 'No' : 'Unknown'}:</strong>{' '}
              {CHECK_TEXTS[name] ?? name}. <span className="muted">{detail}</span>
            </li>
          ))}
        </ul>
      </details>
    </div>
  ))
}

const MEASURES: [key: keyof PointComparison['period']['measures'], label: string, unit: string][] =
  [
    ['max_m3s', 'Highest flow', 'm³/s'],
    ['mean_m3s', 'Average flow', 'm³/s'],
    ['volume_m3', 'Volume', 'million m³'],
    ['q95_m3s', 'High flow, exceeded 5 % of the time', 'm³/s'],
    ['q50_m3s', 'Median flow', 'm³/s'],
    ['q05_m3s', 'Low flow, exceeded 95 % of the time', 'm³/s'],
    ['hours_above', 'Time above the threshold', 'h'],
  ]

const shown = (change: Change, unit: string): Change =>
  unit.startsWith('million')
    ? { ...change, value: change.value / 1e6, difference: change.difference / 1e6 }
    : change

/** A value, and for an alternative how far it is from the baseline. */
function ChangeCell({ change, first }: { change: Change; first: boolean }) {
  return (
    <td>
      {numberText(change.value)}
      {!first && change.difference !== 0 && (
        <>
          <br />
          <small>
            {change.percent === null
              ? differenceText(change.difference)
              : percentText(change.percent)}
          </small>
        </>
      )}
      {!first && change.difference === 0 && (
        <>
          <br />
          <small className="muted">the same</small>
        </>
      )}
    </td>
  )
}

const Heads = ({ analysis, first }: { analysis: Analysis; first: string }) => (
  <thead>
    <tr>
      <th scope="col">{first}</th>
      {analysis.runs.map((run) => (
        <th key={run.position} scope="col">
          {run.title}
        </th>
      ))}
    </tr>
  </thead>
)

function Place({ analysis, point }: { analysis: Analysis; point: PointComparison }) {
  const [other, setOther] = useState(1)
  const [all, setAll] = useState(false)
  const { period, events, frequency, annual_maxima: annual } = point
  const floods = all ? events.windows : events.windows.slice(0, FEW)
  const runs = analysis.runs
  const status = statusOf(analysis.validation, point.name)
  return (
    <>
      {status && <p className="muted">The baseline here: {STATUS_TEXTS[status]}.</p>}
      <p>
        {momentText(period.start)} to {momentText(period.end)}. A flood is above{' '}
        <strong>{numberText(point.threshold_m3s)} m³/s</strong>
        {point.threshold_from === 'quantile'
          ? `, which the baseline exceeds ${numberText(100 * (1 - (analysis.settings.threshold_quantile ?? 0.95)))} % of the time.`
          : ', which you gave.'}
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Whole period">
        <table>
          <caption>The whole period</caption>
          <Heads analysis={analysis} first="Measure" />
          <tbody>
            {MEASURES.map(([key, label, unit]) => (
              <tr key={key}>
                <th scope="row">
                  {label} <small>{unit}</small>
                </th>
                {period.measures[key].map((change, i) => (
                  <ChangeCell key={i} change={shown(change, unit)} first={i === 0} />
                ))}
              </tr>
            ))}
            <tr>
              <th scope="row">
                Floods <small>per year</small>
              </th>
              {frequency.map((each, i) => (
                <td key={i}>
                  {numberText(each.per_year)}
                  <br />
                  <small>
                    {each.events} in all{i > 0 && `, ${differenceText(each.difference)}`}
                  </small>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>

      <Crossing analysis={analysis} place={point.name} />

      <h3>Floods</h3>
      {events.windows.length === 0 ? (
        <p>There is no whole flood in this period.</p>
      ) : (
        <>
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Average change of floods"
          >
            <table>
              <caption>Change of the {events.windows.length} floods from the baseline</caption>
              <Heads analysis={analysis} first="Measure" />
              <tbody>
                {AVERAGES.map(([label, text]) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {events.average.map((each, i) => (
                      <td key={i}>{i === 0 ? '–' : each ? text(each) : 'unknown'}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Every flood">
            <table>
              <caption>Every flood: peak in m³/s, its change, and when it comes</caption>
              <Heads analysis={analysis} first="Flood" />
              <tbody>
                {floods.map((flood) => (
                  <tr key={flood.start}>
                    <th scope="row">{momentText(flood.start)}</th>
                    {flood.runs.map((each, i) => (
                      <td key={i}>
                        {numberText(each.peak_m3s.value)}
                        <br />
                        <small>
                          {i === 0
                            ? momentText(each.peak_time)
                            : `${percentText(each.peak_m3s.percent)}, ${shiftText(each.peak_shift_hours)}`}
                        </small>
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {events.windows.length > FEW && (
            <button type="button" className="button small" onClick={() => setAll(!all)}>
              {all ? 'Show fewer floods' : `Show all ${events.windows.length} floods`}
            </button>
          )}
        </>
      )}
      {events.cut_off > 0 && (
        <p className="muted">
          {events.cut_off} more at the start or end of the period{' '}
          {events.cut_off === 1 ? 'is' : 'are'} not whole, and left out.
        </p>
      )}

      {runs.length > 2 && (
        <div className="start-form">
          <label>
            Alternative in the charts and tests
            <select value={other} onChange={({ target }) => setOther(Number(target.value))}>
              {runs.slice(1).map((run) => (
                <option key={run.position} value={run.position}>
                  {run.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      )}
      <h3>Flow</h3>
      <FlowOfRuns {...{ analysis, point, other }} />

      <h3>Highest flow of each water year</h3>
      <Yearly {...{ analysis, annual, other }} />
      <Steadiness analysis={analysis} place={point.name} position={other} />
    </>
  )
}

type Average = NonNullable<PointComparison['events']['average'][number]>
const AVERAGES: [label: string, text: (average: Average) => string][] = [
  ['Peak, median change', (each) => percentText(each.peak_percent_median)],
  ['Peak, average change', (each) => `${differenceText(each.peak_difference_m3s)} m³/s`],
  [
    'Time of the peak, median shift',
    (each) => (each.shift_hours_median === null ? 'unknown' : shiftText(each.shift_hours_median)),
  ],
  ['Volume, median change', (each) => percentText(each.volume_percent_median)],
  ['Higher or lower peaks', (each) => `${each.peak_higher} higher, ${each.peak_lower} lower`],
]

function Yearly(props: {
  analysis: Analysis
  annual: PointComparison['annual_maxima']
  other: number
}) {
  const { analysis, annual, other } = props
  const { years, left_out: leftOut, ranked } = annual
  const left = leftOut.length > 0 && (
    <p className="muted">Not whole, and left out: {leftOut.join(', ')}.</p>
  )
  if (years.length === 0) {
    return (
      <>
        <p>The period has no whole water year.</p>
        {left}
      </>
    )
  }
  return (
    <>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Highest flow per year">
        <table>
          <caption>Highest flow, m³/s</caption>
          <Heads analysis={analysis} first="Water year" />
          <tbody>
            {years.map(({ year, runs }) => (
              <tr key={year}>
                <th scope="row">{year}</th>
                {runs.map((run, i) => (
                  <ChangeCell key={i} change={run.peak_m3s} first={i === 0} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {left}
      {years.length < ENOUGH_YEARS ? (
        <p className="note">
          {years.length} water {years.length === 1 ? 'year is' : 'years are'} too few to say how
          often a flood comes back.
        </p>
      ) : (
        <>
          <p>
            Each mark is one year, at the return period of its rank. No curve is fitted, and the
            marks at the right are the least certain.
          </p>
          <ReturnPeriods
            runs={[0, other].map((i) => ({
              label: analysis.runs[i]?.title ?? '',
              color: i === 0 ? BASELINE_COLOR : ALTERNATIVE_COLOR,
              points: ranked[i] ?? [],
            }))}
          />
        </>
      )}
    </>
  )
}

/** The main numbers of every place in one view. */
function AllPlaces({ analysis }: { analysis: Analysis }) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-label="All places">
      <table>
        <caption>Median change of the flood peaks, and of the highest flow</caption>
        <thead>
          <tr>
            <th scope="col">Place</th>
            {analysis.runs.slice(1).map((run) => (
              <th key={run.position} scope="col">
                {run.title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {analysis.points.map((point) => (
            <tr key={point.name}>
              <th scope="row">{pointTitle(point)}</th>
              {analysis.runs.slice(1).map(({ position }) => {
                const average = point.events.average[position]
                const highest = point.period.measures.max_m3s[position]
                return (
                  <td key={position}>
                    {average ? percentText(average.peak_percent_median) : 'no floods'}
                    <br />
                    <small>highest flow {highest ? percentText(highest.percent) : 'unknown'}</small>
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
