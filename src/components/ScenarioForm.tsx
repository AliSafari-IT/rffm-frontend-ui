import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { api, type BoundaryFile, type Computer, type FieldError, type RunConfig } from '../data/api'
import { nameOf, settingsFiles } from '../data/basinList'
import { fittingInflows, waitingFloodModels } from '../data/models'
import {
  configOf,
  draftOf,
  freeName,
  newPlace,
  SFINCS,
  TABLES,
  withFlood,
  type Draft,
  type Place,
  type Table,
} from '../data/scenarios'
import { useAction } from '../data/useAction'
import { ActionError, ProblemList } from './ActionError'
import { FileChoice, type Choice } from './FileChoice'

const CHECK_MS = 600

interface Known {
  computers: Computer[] | undefined
  files: BoundaryFile[]
}

interface Part extends Known {
  draft: Draft
  change: (change: Partial<Draft>) => void
}

/** Everything that a run of this scenario needs. `base`: the revision that it starts from. */
export function ScenarioForm(
  props: Known & {
    solver: string
    base?: RunConfig
    closed?: boolean
    /** The button. `changed`: something is different from `base`. */
    actions: (state: { changed: boolean; busy: boolean }) => ReactNode
    onSave: (config: RunConfig) => Promise<void>
    onChanged?: (changed: boolean) => void
  },
) {
  const { solver, base, closed, computers, files, actions, onSave, onChanged } = props
  const [first] = useState(() => draftOf(solver, base))
  const [draft, setDraft] = useState(first)
  const [tried, setTried] = useState(false)
  const { busy, error, problems: refused, run } = useAction()
  const { config, problems } = useMemo(() => configOf(draft, base), [draft, base])
  const found = useCheck(problems.length === 0 && !closed ? config : null)
  const changed = useMemo(() => JSON.stringify(draft) !== JSON.stringify(first), [draft, first])
  useEffect(() => onChanged?.(changed), [changed, onChanged])

  const save = (event: FormEvent) => {
    event.preventDefault()
    setTried(true)
    if (problems.length === 0) void run(() => onSave(config))
  }
  const change = (part: Partial<Draft>) => setDraft((before) => ({ ...before, ...part }))
  const part = { draft, change, computers, files }
  return (
    <form className="start-form scenario-form" onSubmit={save} noValidate>
      <fieldset disabled={closed} className="plain">
        <label>
          {base ? 'Name on the results' : 'Name of the scenario'}
          <input
            className="app-auth-input"
            value={draft.title}
            onChange={(event) => change({ title: event.target.value })}
            maxLength={120}
          />
        </label>
        {solver === SFINCS ? (
          <FloodParts {...part} setDraft={setDraft} />
        ) : (
          <RiverParts {...part} />
        )}
      </fieldset>
      {tried && problems.length > 0 && (
        <div role="alert" className="error">
          <p>This is not complete yet.</p>
          <ul>
            {[...new Set(problems)].map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        </div>
      )}
      <div role="status">
        {found?.length === 0 && changed && (
          <p className="muted">
            No mistakes found. The files on your computer are checked when the run starts.
          </p>
        )}
        {found && found.length > 0 && (
          <div className="error">
            <p>This cannot be saved yet.</p>
            <ProblemList problems={found} />
          </div>
        )}
      </div>
      {!found?.length && <ActionError error={error} problems={refused} />}
      {actions({ changed, busy })}
    </form>
  )
}

/** Asks the API about a config, a moment after the last change. undefined: not known yet. */
function useCheck(config: RunConfig | null): FieldError[] | undefined {
  const sent = config && JSON.stringify(config)
  const [found, setFound] = useState<{ sent: string; problems: FieldError[] }>()
  useEffect(() => {
    if (!sent) return
    const timer = setTimeout(() => {
      api.checkConfig(JSON.parse(sent) as RunConfig).then(
        (problems) => setFound({ sent, problems }),
        // Saving tells what is wrong, also without this check.
        () => {},
      )
    }, CHECK_MS)
    return () => clearTimeout(timer)
  }, [sent])
  return found && found.sent === sent ? found.problems : undefined
}

function Period({ draft, change, children }: Part & { children: ReactNode }) {
  return (
    <fieldset className="options">
      <legend>Which period?</legend>
      <div className="fields">
        <label>
          Start
          <input
            className="app-auth-input"
            type="datetime-local"
            value={draft.start}
            onChange={(event) => change({ start: event.target.value })}
          />
        </label>
        <label>
          End
          <input
            className="app-auth-input"
            type="datetime-local"
            value={draft.end}
            min={draft.start}
            onChange={(event) => change({ end: event.target.value })}
          />
        </label>
      </div>
      <p className="muted">{children}</p>
    </fieldset>
  )
}

/** Starts open when there is something in it. Emptying a field in it must not close it. */
function Fold(props: { title: string; open: boolean; children: ReactNode }) {
  const [open] = useState(props.open)
  return (
    <details open={open}>
      <summary>{props.title}</summary>
      {props.children}
    </details>
  )
}

function Select(props: {
  label: string
  value: string
  onChange: (value: string) => void
  choices: Record<string, string>
}) {
  return (
    <label>
      {props.label}
      <select
        aria-label={props.label}
        value={props.value}
        onChange={(event) => props.onChange(event.target.value)}
      >
        {Object.entries(props.choices).map(([value, label]) => (
          <option key={value} value={value}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}

function RiverParts(part: Part) {
  const { draft, change, computers } = part
  const all = settingsFiles(computers)
  const settings = all.map((file) => ({
    path: file.path,
    label: `${nameOf(file, all)} (${file.path})`,
    problem: file.problem,
  }))
  const tables = Object.keys(TABLES) as Table[]
  return (
    <>
      <FileChoice
        label="Settings file of the basin"
        choices={settings}
        path={draft.path}
        onChange={(path) => change({ path })}
        placeholder="mybasin/wetspa.json"
      />
      <Period {...part}>
        Leave both empty for the period of the settings file. The times follow the clock of your
        tables.
      </Period>
      <fieldset className="options">
        <legend>What is different from the settings file?</legend>
        <div className="fields">
          <Select
            label="Cells"
            value={draft.model}
            onChange={(model) => change({ model })}
            choices={{
              '': 'As in the settings file',
              distributed: 'Every grid cell',
              semi: 'Sub-basins (faster)',
            }}
          />
          <Select
            label="Way of the water"
            value={draft.routing}
            onChange={(routing) => change({ routing })}
            choices={{
              '': 'As in the settings file',
              river: 'Along the river, through the sub-basins',
              outlet: 'Straight to the outlet',
            }}
          />
          <Select
            label="Drainage of the soil"
            value={draft.drainage}
            onChange={(drainage) => change({ drainage })}
            choices={{
              '': 'As in the settings file',
              table: 'Table of the soil types',
              brooks_corey: 'Brooks and Corey, wet for longer',
            }}
          />
        </div>
        <label>
          Parameter values, one on each line
          <textarea
            className="app-auth-input"
            rows={4}
            value={draft.parameters}
            onChange={(event) => change({ parameters: event.target.value })}
            placeholder={'ki 2.5\nk_ep 1.1'}
            autoCapitalize="none"
            spellCheck={false}
          />
        </label>
        <p className="muted">
          What you leave out stays as it is in the settings file. The guide lists{' '}
          <Link to="/guide/parameters">all parameters</Link>.
        </p>
      </fieldset>
      <Fold
        title="Use other tables, such as other rainfall"
        open={tables.some((name) => draft.tables[name])}
      >
        <p className="muted">
          Paths in the runner's folder, for example <code>mybasin/data/rain_wetter.txt</code>. Empty
          keeps the table of the basin.
        </p>
        <div className="fields">
          {tables.map((name) => (
            <label key={name}>
              {TABLES[name]}
              <input
                className="app-auth-input"
                value={draft.tables[name]}
                onChange={(event) =>
                  change({ tables: { ...draft.tables, [name]: event.target.value } })
                }
                maxLength={500}
                autoCapitalize="none"
                spellCheck={false}
              />
            </label>
          ))}
        </div>
      </Fold>
      <FlowForFlood {...part} />
    </>
  )
}

/** Lets the run also write its river flow for a flood model. */
function FlowForFlood({ draft, change, computers }: Part) {
  const floods = waitingFloodModels(computers)
  const id = (crs: string, gauges: string[]) => `${crs} ${gauges.join(',')}`
  const now = draft.gauges.length ? id(draft.crs, draft.gauges) : ''
  const choices: Record<string, string> = { '': 'No' }
  if (now) choices[now] = `Flow at ${draft.gauges.join(', ')}`
  for (const { path, title, crs, gauges } of floods) {
    choices[id(crs!, gauges)] = `${title ?? path} (flow at ${gauges.join(', ')})`
  }
  if (Object.keys(choices).length === 1) return null
  return (
    <Select
      label="Also save the river flow for a flood model"
      value={now}
      onChange={(value) => {
        const flood = floods.find(({ crs, gauges }) => id(crs!, gauges) === value)
        if (flood) change({ crs: flood.crs!, gauges: flood.gauges })
        else if (!value) change({ crs: '', gauges: [] })
      }}
      choices={choices}
    />
  )
}

function FloodParts(part: Part & { setDraft: (change: (before: Draft) => Draft) => void }) {
  const { draft, change, setDraft, computers, files } = part
  const floods = (computers ?? []).flatMap((computer) =>
    (computer.basins?.flood_models ?? []).map((flood) => ({ flood, computer })),
  )
  const chosen = floods.find(({ flood }) => flood.path === draft.path)
  const uploads = files.filter(({ kind }) => kind === 'inflow_file').map(uploaded)
  const own = chosen
    ? fittingInflows(chosen.flood, chosen.computer.basins?.inflows ?? [])
    : (computers ?? []).flatMap((computer) => computer.basins?.inflows ?? [])
  const inflows = [
    ...uploads,
    ...own.map(({ path, title }) => ({ path, label: `${title ?? 'River flow'} (${path})` })),
  ]
  const places = (type: Place['type']) => (
    <Places
      type={type}
      places={draft.places}
      choices={files.filter(({ kind }) => kind === type).map(uploaded)}
      onChange={(next) => change({ places: next })}
    />
  )
  return (
    <>
      <FileChoice
        label="Flood model"
        choices={floods.map(({ flood }) => ({
          path: flood.path,
          label: `${flood.title ?? flood.path} (${flood.path})`,
          problem: flood.problem,
        }))}
        path={draft.path}
        onChange={(path) => {
          const flood = floods.find((each) => each.flood.path === path)?.flood
          setDraft((before) => withFlood(before, path, flood))
        }}
        placeholder="mybasin/flood"
      />
      <Period {...part}>
        Leave both empty for the period of the flood model. Start about a day before the highest
        flow, so that the river can fill up first.
      </Period>
      <fieldset className="options">
        <legend>Which river flow?</legend>
        <div className="option-grid">
          {(
            [
              ['file', 'From a run of WetSpa', 'One inflow file with the flow at all gauges.'],
              [
                'places',
                'Flow that I give',
                'For each river one value, or a table with measured, designed or calculated flow.',
              ],
            ] as const
          ).map(([value, title, about]) => (
            <label key={value} className="option">
              <input
                type="radio"
                name="flow"
                checked={draft.flow === value}
                onChange={() => change({ flow: value })}
              />
              <span>
                <strong>{title}</strong>
                <span>{about}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      {draft.flow === 'file' ? (
        <FileChoice
          label="Inflow file"
          choices={inflows}
          path={draft.inflow}
          onChange={(inflow) => change({ inflow })}
          placeholder="mybasin/runs/2026-12-29-a/inflow.json"
        />
      ) : (
        places('discharge')
      )}
      <Fold
        title="Water levels at the edge, such as a tide"
        open={draft.places.some(({ type }) => type === 'water_level')}
      >
        <p className="muted">
          Only for a flood model with cells that take a water level (mask value 2). Each of those
          cells takes the level between the two nearest places.
        </p>
        {places('water_level')}
      </Fold>
      <Fold title="Settings of SFINCS" open={Boolean(draft.advection || draft.alpha)}>
        <div className="fields">
          <Select
            label="Momentum of the flowing water"
            value={draft.advection}
            onChange={(advection) => change({ advection })}
            choices={{ '': 'As in the flood model', true: 'Counts', false: 'Left out (faster)' }}
          />
          <label>
            Alpha, from 0.1 to 0.75. Lower is more stable and slower.
            <input
              className="app-auth-input"
              inputMode="decimal"
              value={draft.alpha}
              onChange={(event) => change({ alpha: event.target.value })}
              placeholder="As in the flood model"
            />
          </label>
        </div>
      </Fold>
    </>
  )
}

const uploaded = (file: BoundaryFile): Choice => ({
  path: file.workspace_path,
  label: `${file.name} (uploaded${file.vertical_datum ? `, m ${file.vertical_datum}` : ''})`,
})

const VALUE = ' value'

function Places(props: {
  type: Place['type']
  /** Of both types. */
  places: Place[]
  choices: Choice[]
  onChange: (places: Place[]) => void
}) {
  const { type, places, choices, onChange } = props
  const river = type === 'discharge'
  const rows = places.filter((place) => place.type === type)
  const change = (key: number, part: Partial<Place>) =>
    onChange(places.map((place) => (place.key === key ? { ...place, ...part } : place)))
  return (
    <div className="places">
      {rows.map((place) => {
        const called = place.name || (river ? 'river' : 'water level')
        return (
          <fieldset key={place.key} className="place">
            <legend>{called}</legend>
            <div className="fields">
              <label>
                Name
                <input
                  className="app-auth-input"
                  value={place.name}
                  onChange={(event) => change(place.key, { name: event.target.value })}
                  maxLength={64}
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </label>
              <label>
                {river ? 'Place: a name in the flood model, or x, y' : 'Place: x, y'}
                <input
                  className="app-auth-input"
                  value={place.at}
                  onChange={(event) => change(place.key, { at: event.target.value })}
                  placeholder="362550, 3996510"
                  autoCapitalize="none"
                  spellCheck={false}
                />
              </label>
              <Select
                label={river ? 'Flow' : 'Water level'}
                value={place.path === null ? VALUE : 'table'}
                onChange={(value) => change(place.key, { path: value === VALUE ? null : '' })}
                choices={{ [VALUE]: 'One value during the whole run', table: KINDS_TABLE }}
              />
              {place.path === null ? (
                <label>
                  {river ? 'Value in m³/s' : 'Value in m'}
                  <input
                    className="app-auth-input"
                    inputMode="decimal"
                    value={place.value}
                    onChange={(event) => change(place.key, { value: event.target.value })}
                  />
                </label>
              ) : (
                <FileChoice
                  label="Table"
                  choices={choices}
                  path={place.path}
                  onChange={(path) => change(place.key, { path })}
                  placeholder="mybasin/data/flow.csv"
                />
              )}
            </div>
            <button
              type="button"
              className="button small"
              aria-label={`Remove ${called}`}
              onClick={() => onChange(places.filter(({ key }) => key !== place.key))}
            >
              Remove
            </button>
          </fieldset>
        )
      })}
      <div>
        <button
          type="button"
          className="button small"
          onClick={() => onChange([...places, newPlace(type, { name: freeName(type, places) })])}
        >
          {river ? 'Add a river' : 'Add a water level'}
        </button>
      </div>
      <p className="muted">
        Coordinates are in the coordinate system of the flood model
        {river
          ? ', in a cell of the river.'
          : '. Levels count from its vertical datum, which nothing can check for you.'}{' '}
        A table comes from the boundary files of this project, or from your computer.
      </p>
    </div>
  )
}

const KINDS_TABLE = 'A table over time'
