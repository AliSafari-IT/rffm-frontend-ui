import { useSearchParams } from 'react-router'
import { ModelersOnly } from '../components/ModelersOnly'
import { BasinStep } from '../components/setup/BasinStep'
import { DataStep } from '../components/setup/DataStep'
import { folderOf, isActive, type User } from '../data/api'
import { MODELS, openFindings, useSetup, type Setup } from '../data/setup'
import { useBasins, type Basin } from '../data/useBasins'

const STEPS = [
  { id: 'basin', name: 'Basin and model' },
  { id: 'data', name: 'Input data' },
] as const
type StepId = (typeof STEPS)[number]['id']

export function NewCalibration() {
  return (
    <ModelersOnly title="Set up a calibration" wide>
      {(user) => <SetupPage key={user.id} user={user} />}
    </ModelersOnly>
  )
}

function SetupPage({ user }: { user: User }) {
  const [search, setSearch] = useSearchParams()
  const { setup, change } = useSetup(user.id)
  const { basins, loaded, error, reload } = useBasins()
  const basin = basins.find((b) => b.path === setup.path)
  const at = Math.max(
    0,
    STEPS.findIndex((s) => s.id === search.get('step')),
  )
  const step = STEPS[at] ?? STEPS[0]
  const go = (id: StepId) => void setSearch({ step: id })
  const open: Record<StepId, string> = {
    basin: [!basin && 'basin', setup.distributed === null && 'model'].filter(Boolean).join(', '),
    data: dataState(setup, basin).open,
  }
  const next = STEPS[at + 1]
  const before = STEPS[at - 1]

  return (
    <div className="setup">
      <div className="setup-main">
        <nav aria-label="Steps" className="steps">
          <ol>
            {STEPS.map(({ id, name }) => (
              <li key={id}>
                <button
                  type="button"
                  aria-current={id === step.id ? 'step' : undefined}
                  onClick={() => go(id)}
                >
                  {name} <small className={open[id] ? 'open' : 'done'}>{open[id] || 'Done'}</small>
                </button>
              </li>
            ))}
          </ol>
        </nav>
        {error && (
          <p role="alert" className="error">
            {error}
          </p>
        )}
        {!loaded && !error && <p role="status">Loading…</p>}
        {loaded && step.id === 'basin' && (
          <BasinStep setup={setup} change={change} basins={basins} reload={reload} />
        )}
        {loaded && step.id === 'data' && (
          <DataStep setup={setup} change={change} basin={basin} reload={reload} />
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
      <Summary setup={setup} basin={basin} />
    </div>
  )
}

/** The input data in a few words: what they are, and what is still open. */
function dataState(setup: Setup, basin: Basin | undefined): { text: string; open: string } {
  if (!basin) return { text: 'Not chosen', open: 'open' }
  if (isActive(basin.latest)) return { text: 'Being checked', open: 'checking' }
  if (basin.latest.status !== 'succeeded' || basin.problem) {
    return { text: 'The check did not work', open: 'not checked' }
  }
  if (!basin.data) return { text: 'Loading…', open: 'open' }
  const { errors, warnings } = openFindings(setup, basin.data)
  if (errors) return { text: count(errors, 'problem') + ' to fix', open: `${errors} to fix` }
  if (warnings)
    return { text: count(warnings, 'warning') + ' to read', open: `${warnings} to read` }
  return { text: 'Checked', open: '' }
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function Summary({ setup, basin }: { setup: Setup; basin: Basin | undefined }) {
  const model = MODELS.find((m) => m.distributed === setup.distributed)
  const rows = [
    ['Basin', basin && folderOf(basin.path)],
    ['Model', model?.name],
    ['Input data', basin && dataState(setup, basin).text],
  ]
  return (
    <aside aria-labelledby="summary" className="setup-summary">
      <h2 id="summary">Your calibration</h2>
      <dl>
        {rows.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd className={value ? undefined : 'open'}>{value || 'Not chosen'}</dd>
          </div>
        ))}
      </dl>
      <p className="muted">
        Your choices stay in this browser. Nothing starts before you press Start in the last step.
      </p>
    </aside>
  )
}
