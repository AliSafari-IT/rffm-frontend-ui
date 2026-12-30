import { useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { ModelersOnly } from '../components/ModelersOnly'
import { BasinStep } from '../components/setup/BasinStep'
import { DataStep } from '../components/setup/DataStep'
import { ObjectiveStep } from '../components/setup/ObjectiveStep'
import { ParameterStep } from '../components/setup/ParameterStep'
import { PeriodStep } from '../components/setup/PeriodStep'
import { ReviewStep } from '../components/setup/ReviewStep'
import { SearchStep } from '../components/setup/SearchStep'
import { api, folderOf, type User } from '../data/api'
import { settingsFiles } from '../data/basinList'
import { OBJECTIVE_CHOICES, sumRuns } from '../data/calibration'
import { isDay, periodText } from '../data/dates'
import {
  checkSetup,
  methodName,
  MODELS,
  useSetup,
  withBasin,
  type Check,
  type Setup,
  type StepId,
} from '../data/setup'
import { useAction } from '../data/useAction'
import { useBasins, useLinked } from '../data/useBasins'
import { useTimeText } from '../data/useTiming'

const STEPS: { id: StepId; name: string }[] = [
  { id: 'basin', name: 'Basin and model' },
  { id: 'data', name: 'Input data' },
  { id: 'periods', name: 'Periods' },
  { id: 'objective', name: 'Objective' },
  { id: 'parameters', name: 'Parameters' },
  { id: 'search', name: 'Search' },
  { id: 'review', name: 'Review' },
]

export function NewCalibration() {
  return (
    <ModelersOnly title="Set up a calibration">
      {(user) => <SetupPage key={user.id} user={user} />}
    </ModelersOnly>
  )
}

/** The first and last day of the calibration, and of the validation. */
function linkedDates(text: string | null): Setup['dates'] | undefined {
  const days = text?.split(',') ?? []
  if (days.length !== 4 || !days.every(isDay)) return undefined
  const [calStart, calEnd, valStart, valEnd] = days as [string, string, string, string]
  return { calStart, calEnd, valStart, valEnd }
}

function SetupPage({ user }: { user: User }) {
  const navigate = useNavigate()
  const [query, setQuery] = useSearchParams()
  const { setup, change } = useSetup(user.id)
  const { basins, loaded: checksLoaded, error, reload } = useBasins()
  const { computers, error: noComputers } = useLinked()
  const loaded = checksLoaded && (computers !== undefined || noComputers !== '')
  const files = settingsFiles(computers)
  const starting = useAction()
  const started = useRef(false)

  // A link can name the basin: /runs/new-calibration?settings=<path>
  // and also the periods of its project: &periods=<four days>
  const linked = query.get('settings')
  const periods = query.get('periods')
  const known =
    basins.some((b) => b.path === linked) || files.some((f) => f.path === linked && !f.problem)
  useEffect(() => {
    if (!linked || !known) return
    const dates = linkedDates(periods)
    change((before) => {
      const setup = withBasin(before, linked)
      return dates ? { ...setup, dates, noValidation: false } : setup
    })
    // Otherwise a reload would undo a later choice.
    void setQuery({ step: 'basin' }, { replace: true })
  }, [linked, known, periods, change, setQuery])

  const basin = basins.find((b) => b.path === setup.path)
  const file = files.find((f) => f.path === setup.path)
  const check = checkSetup(setup, basin, file !== undefined)
  const total = check.runs && sumRuns(check.runs)
  const time = useTimeText(setup.path, setup.distributed, total)
  const at = Math.max(
    0,
    STEPS.findIndex((s) => s.id === query.get('step')),
  )
  const step = STEPS[at]?.id ?? 'basin'
  const before = STEPS[at - 1]
  const next = STEPS[at + 1]
  const go = (id: StepId) => {
    void setQuery({ step: id })
    window.scrollTo?.({ top: 0 })
  }

  const start = () => {
    // A second click can come before the button is switched off.
    if (started.current || !check.options || !setup.path) return
    started.current = true
    const { options } = check
    const { path } = setup
    void starting.run(async () => {
      try {
        const run = await api.startCalibration(path, options)
        await navigate(`/runs/${run.id}`)
      } catch (problem) {
        started.current = false
        throw problem
      }
    })
  }

  return (
    <div className="setup">
      <nav aria-label="Steps" className="steps">
        <ol>
          {STEPS.map(({ id, name }) => (
            <li key={id}>
              <button
                type="button"
                aria-current={id === step ? 'step' : undefined}
                onClick={() => go(id)}
              >
                {name} <StepMark id={id} setup={setup} check={check} />
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <div className="setup-main">
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {!loaded && !error && <p role="status">Loading…</p>}
        {loaded && step === 'basin' && (
          <BasinStep
            setup={setup}
            change={change}
            basins={basins}
            computers={computers}
            lost={noComputers !== ''}
            reload={reload}
            newPath={linked && !known ? linked : ''}
          />
        )}
        {loaded && step === 'data' && (
          <DataStep setup={setup} change={change} basin={basin} file={file} reload={reload} />
        )}
        {loaded && step === 'periods' && (
          <PeriodStep setup={setup} change={change} data={basin?.data} periods={check.periods} />
        )}
        {step === 'objective' && (
          <ObjectiveStep setup={setup} change={change} needed={!check.search.onlyTest} />
        )}
        {loaded && step === 'parameters' && (
          <ParameterStep
            setup={setup}
            change={change}
            rows={check.parameters}
            stepHours={basin?.data?.stepHours ?? 24}
          />
        )}
        {step === 'search' && (
          <SearchStep setup={setup} change={change} check={check} time={time} />
        )}
        {loaded && step === 'review' && (
          <ReviewStep
            setup={setup}
            basin={basin}
            check={check}
            time={time}
            busy={starting.busy}
            error={starting.error}
            onGo={go}
            onStart={start}
          />
        )}
        <div className="actions">
          {before && (
            <button type="button" className="button" onClick={() => go(before.id)}>
              Back
            </button>
          )}
          {next && (
            <button type="button" className="button primary" onClick={() => go(next.id)}>
              Next: {next.name}
            </button>
          )}
        </div>
      </div>
      <Summary
        setup={setup}
        path={(basin ?? file)?.path}
        check={check}
        total={total}
        time={time}
        onGo={go}
      />
    </div>
  )
}

const openIn = (check: Check, step: StepId) => check.missing.filter((m) => m.step === step).length

function StepMark({ id, setup, check }: { id: StepId; setup: Setup; check: Check }) {
  if (id === 'review') return null
  const open = openIn(check, id)
  if (open) return <small className="open">{open} open</small>
  // Without a basin there is nothing to say about its data and its parameters.
  if (!check.periods && (id === 'data' || id === 'parameters')) return null
  // Nothing was changed here, so the modeler may not have looked at it yet.
  const untouched = (id === 'parameters' || id === 'search') && !Object.keys(setup[id]).length
  return <small className="done">{untouched ? 'Suggested' : 'Done'}</small>
}

function Summary(props: {
  setup: Setup
  path: string | undefined
  check: Check
  total: number | null
  time: string
  onGo: (step: StepId) => void
}) {
  const { setup, path, check, total, time, onGo } = props
  const { periods, search } = check
  const { calStart, calEnd, valStart, valEnd } = setup.dates
  const known = periods !== null && periods.complete && !periods.errors.length
  const active = check.parameters.filter((row) => row.on).length
  const first = (step: StepId) => check.missing.find((m) => m.step === step)?.text
  const rows: [step: StepId, name: string, value: string | undefined | false, open?: boolean][] = [
    ['basin', 'Basin', path && folderOf(path)],
    [
      'basin',
      'Model',
      MODELS.find((m) => m.distributed === setup.distributed)?.name ?? 'Choose a model',
      setup.distributed === null,
    ],
    ['data', 'Input data', path && !openIn(check, 'data') && 'Checked'],
    ['periods', 'Calibration period', known && periodText(calStart, calEnd)],
    [
      'periods',
      'Validation period',
      setup.noValidation ? 'None' : known && periodText(valStart, valEnd),
    ],
    [
      'objective',
      'Minimise',
      search.onlyTest
        ? 'Not needed'
        : OBJECTIVE_CHOICES.find((o) => o.key === setup.objective)?.name,
    ],
    [
      'parameters',
      'Parameters',
      active > 0 && !openIn(check, 'parameters') && `${active} searched`,
    ],
    [
      'search',
      'Search',
      !openIn(check, 'search') &&
        (search.onlyTest
          ? 'Only test the parameters'
          : `${methodName(search.method)}, ${search.budget} runs`),
    ],
  ]
  return (
    <aside aria-labelledby="summary" className="setup-summary">
      <h2 id="summary">Your calibration</h2>
      <ul>
        {rows.map(([step, name, value, open = !value]) => (
          <li key={name}>
            <button type="button" onClick={() => onGo(step)}>
              <span>{name}</span>
              <strong className={open ? 'open' : undefined}>
                {value || first(step) || 'Not known yet'}
              </strong>
            </button>
          </li>
        ))}
      </ul>
      <p>
        {total !== null && <strong>{total} model runs. </strong>}
        Estimated time: {time}
      </p>
      <p className="muted">
        Your choices stay in this browser. Nothing starts before you press Start in the review.
      </p>
    </aside>
  )
}
