import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { Connection } from '../components/Connection'
import { ModelersOnly } from '../components/ModelersOnly'
import { RunStatusBadge } from '../components/RunStatusBadge'
import { LandCoverChange } from '../components/study/LandCoverChange'
import { MeasuredFlow } from '../components/study/MeasuredFlow'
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
      <section aria-labelledby="runs">
        <h2 id="runs">Runs</h2>
        <Runs {...{ experiment, user, reload }} />
      </section>
      <section aria-labelledby="measured">
        <h2 id="measured">Measured flow</h2>
        <MeasuredFlow
          {...{ experiment, reload }}
          projectId={study.project_id}
          closed={study.archived}
        />
      </section>
      <section aria-labelledby="compare">
        <h2 id="compare">Comparisons</h2>
        <Comparisons experiment={experiment} />
      </section>
      <section aria-labelledby="sets">
        <h2 id="sets">Other parameter values</h2>
        <ParameterSets experiment={experiment} closed={study.archived} />
      </section>
      <section aria-labelledby="plan">
        <h2 id="plan">The plan</h2>
        <Plan experiment={experiment} />
      </section>
      <Statements {...{ study, experiment, reload }} />
    </>
  )
}

function Runs(props: { experiment: Experiment; user: User; reload: () => void }) {
  const { experiment, user, reload } = props
  const { busy, error, run } = useAction()
  const start = () =>
    void run(async () => {
      await api.runExperiment(experiment.id)
      reload()
    })
  const waiting = experiment.members.find(({ run }) => run && isActive(run))?.run
  const again = experiment.members.some((member) => member.run)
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
      {needsRuns(experiment) && (
        <button type="button" className="button primary" disabled={busy} onClick={start}>
          {again ? 'Start the missing runs' : `Start all ${experiment.members.length} runs`}
        </button>
      )}
      <ActionError error={error} />
    </>
  )
}

const MONTHS = Array.from({ length: 12 }, (_, i) =>
  new Date(2000, i, 1).toLocaleString('en', { month: 'long' }),
)

function Comparisons({ experiment }: { experiment: Experiment }) {
  const navigate = useNavigate()
  const { busy, error, problems, run } = useAction()
  const [warmup, setWarmup] = useState('365')
  const [quantile, setQuantile] = useState('95')
  const [separation, setSeparation] = useState('72')
  const [month, setMonth] = useState('10')
  const [label, setLabel] = useState<'start' | 'end'>('start')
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
            <button className="button primary" disabled={busy}>
              Compare the runs
            </button>
          </div>
          <p className="muted">
            Each comparison is kept with these choices. Make another one to see how much they
            matter.
          </p>
        </form>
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
