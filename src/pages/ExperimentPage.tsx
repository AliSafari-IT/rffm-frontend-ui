import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { Connection } from '../components/Connection'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunStatusBadge } from '../components/RunStatusBadge'
import { LandCoverChange } from '../components/study/LandCoverChange'
import { MeasuredFlow } from '../components/study/MeasuredFlow'
import { RunProgress } from '../components/study/RunProgress'
import { WeatherChange } from '../components/study/WeatherChange'
import { Notes } from '../components/study/Notes'
import { ParameterSets } from '../components/study/ParameterSets'
import { api, isActive, type User } from '../data/api'
import {
  isReady,
  unfinished,
  needsRuns,
  numberText,
  pointTitle,
  type Evidence,
  type Experiment,
  type StudyDetail,
} from '../data/studies'
import { useAction } from '../data/useAction'
import { usePolling } from '../data/usePolling'

/** The plan of one experiment, its runs, and the comparisons that were made of them. */
export function ExperimentPage() {
  const { id = '' } = useParams()
  return (
    <ModelersOnly title="Experiment">
      {(user) => <Opened key={id} id={id} user={user} />}
    </ModelersOnly>
  )
}

const running = ({ experiment }: { experiment: Experiment }) =>
  experiment.members.some(({ run }) => run && isActive(run)) ||
  (experiment.ensembles ?? []).some(({ job }) => isActive(job))

function Opened({ id, user }: { id: string; user: User }) {
  const load = useCallback(async () => {
    const experiment = await api.experiment(id)
    return { experiment, study: await api.study(experiment.study_id) }
  }, [id])
  const { data, error, reload } = usePolling(load, running)
  if (!data) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  const { experiment, study } = data
  return (
    <>
      <p>
        <Link to={`/studies/${study.id}`}>{study.title}</Link>
      </p>
      <h2>{experiment.title}</h2>
      <p className="lines">{study.question}</p>
      <ActionError error={error} />
      <NextSteps {...{ experiment, reload }} />
      <section aria-labelledby="runs">
        <h2 id="runs">Runs</h2>
        <Runs {...{ experiment, user }} />
      </section>
      <section aria-labelledby="compare">
        <h2 id="compare">Comparisons</h2>
        <Comparisons experiment={experiment} />
      </section>
      <section aria-labelledby="more">
        <h2 id="more">Test it further</h2>
        <p className="muted">You do not need these two for a result.</p>
        <details open={(experiment.observations ?? []).length > 0}>
          <summary>Measured flow: how well does the model follow it?</summary>
          <section aria-label="Measured flow">
            <MeasuredFlow
              {...{ experiment, reload }}
              projectId={study.project_id}
              closed={study.archived}
            />
          </section>
        </details>
        <details open={(experiment.ensembles ?? []).length > 0}>
          <summary>Other parameter values: does the effect depend on the calibration?</summary>
          <section aria-label="Other parameter values">
            <ParameterSets experiment={experiment} closed={study.archived} />
          </section>
        </details>
      </section>
      <section aria-labelledby="plan">
        <h2 id="plan">The plan</h2>
        <p>
          It stays as it is, so the results always belong to it.{' '}
          {!study.archived && (
            <Link to={`/studies/${study.id}/new-experiment?copy=${experiment.id}`}>
              Make a changed copy
            </Link>
          )}
        </p>
        <Plan experiment={experiment} />
      </section>
      <Statements {...{ study, experiment, reload }} />
    </>
  )
}

/** The settings of a comparison that fit most basins. */
const USUAL = {
  warmup_days: 365,
  threshold_quantile: 0.95,
  separation_hours: 72,
  water_year_month: 10,
  time_label: 'start',
} as const

/** The way from the saved plan to a result, with the one thing to do now. */
function NextSteps({ experiment, reload }: { experiment: Experiment; reload: () => void }) {
  const navigate = useNavigate()
  const { busy, error, problems, run } = useAction()
  const { members, analyses } = experiment
  const finished = members.filter((member) => member.run?.status === 'succeeded').length
  const going = members.some((member) => member.run && isActive(member.run))
  const failed = members.filter((member) => member.run?.status === 'failed').length
  const again = members.some((member) => member.run)
  const missing = unfinished(experiment)
  const ready = isReady(experiment)
  const newest = analyses[0]
  const start = () =>
    void run(async () => {
      await api.runExperiment(experiment.id)
      reload()
    })
  const compare = () =>
    void run(async () => {
      const analysis = await api.analyse(experiment.id, {
        ...USUAL,
        ...(missing.length > 0 && { allow_missing: true }),
      })
      await navigate(`/analyses/${analysis.id}`)
    })
  const now = newest ? 2 : ready && !going ? 1 : 0
  const startButton = needsRuns(experiment) && (
    <button
      type="button"
      className={now === 0 ? 'button primary' : 'button small'}
      disabled={busy}
      onClick={start}
    >
      {again ? 'Start the missing runs' : `Start all ${members.length} runs`}
    </button>
  )
  const step = (at: number) => ({
    className: at < now ? 'done' : undefined,
    'aria-current': at === now ? ('step' as const) : undefined,
  })
  return (
    <section className="first-steps" aria-labelledby="next">
      <h2 id="next">{newest ? 'Your result is ready' : 'What to do now'}</h2>
      <ol>
        <li {...step(0)}>
          <h3>Run the models</h3>
          <p>
            {!again
              ? 'The plan is saved. Your computer now has to run it.'
              : `${finished} of ${members.length} runs are finished${failed ? `, ${failed} failed` : ''}.`}
            {going && ' You can close this page: your computer goes on.'}
            {failed > 0 && !going && ' The list below says why.'}
          </p>
          {startButton}
        </li>
        <li {...step(1)}>
          <h3>Compare them</h3>
          <p>
            {now === 0 ? 'When the runs are finished.' : 'The floods of every run, side by side.'}
          </p>
          {now === 1 && missing.length > 0 && (
            <p>
              <strong>Not finished: {missing.join(', ')}.</strong> A comparison now leaves{' '}
              {missing.length === 1 ? 'it' : 'them'} out.
            </p>
          )}
          {now === 1 && (
            <button type="button" className="button primary" disabled={busy} onClick={compare}>
              Compare the runs
            </button>
          )}
        </li>
        <li {...step(2)}>
          <h3>See what changes</h3>
          <p>Tables and charts for every place, and a report to download.</p>
          {newest && (
            <Link className="button primary" to={`/analyses/${newest.id}`}>
              See the result
            </Link>
          )}
        </li>
      </ol>
      <ActionError error={error} problems={problems} />
    </section>
  )
}

function Runs({ experiment, user }: { experiment: Experiment; user: User }) {
  const waiting = experiment.members.find(({ run }) => run && isActive(run))?.run
  return (
    <>
      <ul className="rows">
        {experiment.members.map((member) => (
          <li key={member.position}>
            <span>
              <strong>{member.title}</strong>
              <small>
                {member.role === 'baseline' ? 'Baseline' : 'Alternative'} ·{' '}
                <Link to={`/scenarios/${member.scenario_id}?revision=${member.revision}`}>
                  Settings
                </Link>
                {member.run && (
                  <>
                    {' · '}
                    <Link to={`/runs/${member.run.id}`}>Run and log</Link>
                  </>
                )}
              </small>
              {member.run?.error && <small className="error">{member.run.error}</small>}
              {member.run?.status === 'running' && (
                <RunProgress key={member.run.id} id={member.run.id} experiment={experiment} />
              )}
            </span>
            {member.run ? (
              <RunStatusBadge status={member.run.status} />
            ) : (
              <span className="muted">Not started</span>
            )}
          </li>
        ))}
      </ul>
      {waiting && (
        <Connection
          run={{ ...waiting, log: [], options: null, progress: null }}
          mine={waiting.owner_id === user.id}
        />
      )}
    </>
  )
}

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleString('en', { month: 'long' }),
)

function Comparisons({ experiment }: { experiment: Experiment }) {
  const navigate = useNavigate()
  const { busy, error, problems, run } = useAction()
  const [warmup, setWarmup] = useState(String(USUAL.warmup_days))
  const [quantile, setQuantile] = useState(String(USUAL.threshold_quantile * 100))
  const [separation, setSeparation] = useState(String(USUAL.separation_hours))
  const [month, setMonth] = useState(String(USUAL.water_year_month))
  const [label, setLabel] = useState<'start' | 'end'>(USUAL.time_label)
  const missing = unfinished(experiment)
  const compare = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const analysis = await api.analyse(experiment.id, {
        warmup_days: Number(warmup),
        threshold_quantile: Number((Number(quantile) / 100).toFixed(6)),
        separation_hours: Number(separation),
        water_year_month: Number(month),
        time_label: label,
        ...(missing.length > 0 && { allow_missing: true }),
      })
      await navigate(`/analyses/${analysis.id}`)
    })
  }
  return (
    <>
      <ul className="rows">
        {experiment.analyses.map((analysis) => (
          <li key={analysis.id}>
            <Link to={`/analyses/${analysis.id}`}>
              Comparison of {new Date(analysis.created_at).toLocaleString()}
            </Link>
          </li>
        ))}
      </ul>
      {!isReady(experiment) ? (
        <p className="muted">
          You can compare the runs when the baseline and another run are finished.
        </p>
      ) : (
        <details>
          <summary>Compare with other settings</summary>
          <form className="start-form" onSubmit={compare}>
            {missing.length > 0 && (
              <p className="note">
                <strong>Not finished: {missing.join(', ')}.</strong> A comparison now leaves{' '}
                {missing.length === 1 ? 'it' : 'them'} out, and everything that needs{' '}
                {missing.length === 1 ? 'it' : 'them'} stays unknown.
              </p>
            )}
            <div className="fields">
              <label>
                Days to leave out at the start
                <input
                  className="app-auth-input"
                  type="number"
                  min={0}
                  max={36500}
                  value={warmup}
                  onChange={({ target }) => setWarmup(target.value)}
                  required
                />
                <small className="muted">The first soil moisture is a guess.</small>
              </label>
              <label>
                A flood is above this % of the flow
                <input
                  className="app-auth-input"
                  type="number"
                  min={50}
                  max={99.99}
                  step={0.01}
                  value={quantile}
                  onChange={({ target }) => setQuantile(target.value)}
                  required
                />
                <small className="muted">Of the baseline, at each place.</small>
              </label>
              <label>
                Floods closer than this are one (hours)
                <input
                  className="app-auth-input"
                  type="number"
                  min={0}
                  max={8760}
                  value={separation}
                  onChange={({ target }) => setSeparation(target.value)}
                  required
                />
              </label>
              <label>
                A water year begins in
                <select value={month} onChange={({ target }) => setMonth(target.value)}>
                  {MONTHS.map((name, i) => (
                    <option key={name} value={i + 1}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                A time in the weather tables is
                <select
                  value={label}
                  onChange={({ target }) => setLabel(target.value as typeof label)}
                >
                  <option value="start">the start of its step</option>
                  <option value="end">the end of its step</option>
                </select>
                <small className="muted">
                  Tables of Prepare data have the start, unless you chose otherwise.
                </small>
              </label>
            </div>
            <div>
              <button className="button" disabled={busy}>
                Compare with these settings
              </button>
            </div>
            <p className="muted">
              Each comparison is kept with its settings. Make another one to see how much they
              matter.
            </p>
          </form>
        </details>
      )}
      <ActionError error={error} problems={problems} />
    </>
  )
}

function Plan({ experiment }: { experiment: Experiment }) {
  return (
    <>
      <dl className="facts">
        <div>
          <dt>Settings file</dt>
          <dd>{experiment.config_path}</dd>
        </div>
        <div>
          <dt>Compared at</dt>
          <dd>
            Outlet of the basin
            {experiment.points.map((point) => `, ${pointTitle(point)}`)}
          </dd>
        </div>
      </dl>
      <h3>Evidence for the baseline</h3>
      <EvidenceTable evidence={experiment.evidence} />
      {experiment.members.map(
        ({ position, title, land_cover: cover, climate }) =>
          (cover || climate) && (
            <article key={position}>
              <h3>{title}</h3>
              {cover && <LandCoverChange cover={cover} />}
              {climate && <WeatherChange climate={climate} />}
            </article>
          ),
      )}
    </>
  )
}

const SCORES = { nse: 'NSE', log_nse: 'NSE of low flow', kge: 'KGE', pbias: 'Volume error, %' }

export function EvidenceTable({ evidence }: { evidence: Evidence | null }) {
  if (!evidence) {
    return (
      <p className="note">
        <strong>There is no calibration with this experiment.</strong> Only measured flow that you
        add can show how well the baseline simulates real floods.
      </p>
    )
  }
  const cell = (value: number | null | undefined) =>
    value === null || value === undefined ? '–' : numberText(value)
  return (
    <>
      <div className="table-wrap">
        <table>
          <caption>Agreement with measured flow, under the present conditions</caption>
          <thead>
            <tr>
              <th scope="col">Period</th>
              {Object.values(SCORES).map((name) => (
                <th key={name} scope="col">
                  {name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {(['calibration', 'validation'] as const).map(
              (period) =>
                evidence[period] && (
                  <tr key={period}>
                    <th scope="row">
                      {period === 'calibration' ? 'Calibration' : 'Validation'}
                      <br />
                      <small className="muted">
                        {evidence[`${period}_period`]?.map((day) => day.slice(0, 10)).join(' to ')}
                      </small>
                    </th>
                    {Object.keys(SCORES).map((key) => (
                      <td key={key}>{cell(evidence[period]?.[key])}</td>
                    ))}
                  </tr>
                ),
            )}
          </tbody>
        </table>
      </div>
      {!evidence.validation && (
        <p className="note">
          There is no validation period: the model was only compared with flow that it was fitted
          to.
        </p>
      )}
      <p>
        <Link to={`/runs/${evidence.job_id}`}>See the calibration</Link>
      </p>
    </>
  )
}

function Statements(props: { study: StudyDetail; experiment: Experiment; reload: () => void }) {
  const { study, experiment, reload } = props
  const own = study.notes.filter((note) => note.experiment_id === experiment.id)
  return (
    <section aria-labelledby="statements">
      <h2 id="statements">What you state</h2>
      <p className="muted">
        In your words, about this experiment. Calculated results never go here by themselves.
      </p>
      <Notes
        studyId={study.id}
        notes={own}
        kinds={['hypothesis', 'assumption', 'interpretation', 'limitation']}
        experimentId={experiment.id}
        closed={study.archived}
        reload={reload}
      />
    </section>
  )
}
