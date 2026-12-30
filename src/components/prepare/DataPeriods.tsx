import { commonDays, seriesDays, type Days, type SeriesDays } from '../../data/dataPeriods'
import { periodText } from '../../data/dates'
import type { MapProjectState, MapStep } from '../../data/mapSteps'

const text = (days: Days | undefined) => (days ? periodText(...days) : 'no days with data found')

/** The first and last day of the data of a project, for the top of its page. */
export function DataPeriods({ project }: { project: MapProjectState }) {
  if (!project.series) return null
  const { weather, flow } = seriesDays(project)
  const same = new Set(weather.map(({ days }) => days?.join())).size === 1
  const chosen: { name: string; days: Days | undefined }[] = [
    ...(same && weather.length > 1 ? [{ name: 'Weather', days: weather[0]!.days }] : weather),
    ...(flow ? [flow] : []),
  ]
  // Before the files are chosen, the files themselves are a clue.
  const files = Object.entries(project.series).map(([name, days]) => ({ name, days }))
  const shown = chosen.length > 0 ? chosen : files.slice(0, 6)
  if (shown.length === 0) return null
  return (
    <section aria-label="Available data">
      <dl className="facts">
        {shown.map(({ name, days }) => (
          <div key={name}>
            <dt>{chosen.length > 0 ? `${name}, available data` : name}</dt>
            <dd>{text(days)}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

/** Beside the fields for days: which days can be chosen, given the files that are chosen now. */
export function DaysToChoose(props: {
  step: MapStep
  project: MapProjectState
  typed: Record<string, string>
  onType: (key: string, text: string) => void
}) {
  const { step, project, typed, onType } = props
  if (!project.series || !step.options.some((option) => option.type === 'date')) return null
  const series = seriesDays(project, typed)
  if (step.name !== 'forcing') return <PreparedDays {...series} />

  const { weather, flow } = series
  if (weather.length === 0 && !flow) {
    return <p className="note">Choose your files below, and the days that they cover show here.</p>
  }
  const common = commonDays(weather.map(({ days }) => days))
  return (
    <div className="note" role="status">
      <p>
        <strong>Days with data in the files that you chose</strong>
      </p>
      <ul>
        {[...weather, ...(flow ? [flow] : [])].map(({ name, days }) => (
          <li key={name}>
            {name}: {text(days)}
          </li>
        ))}
      </ul>
      {common && (
        <button
          type="button"
          className="button small"
          onClick={() => {
            onType('forcing.start', common[0])
            onType('forcing.end', common[1])
          }}
        >
          Use {periodText(...common)}
        </button>
      )}
      {!common && weather.length > 1 && weather.every(({ days }) => days) && (
        <p>These weather series have no days in common.</p>
      )}
    </div>
  )
}

/** For the calibration and validation: they lie inside the series that an earlier step made. */
function PreparedDays({ prepared, flow }: SeriesDays) {
  if (!prepared && !flow) return null
  const both = prepared && flow?.days && commonDays([prepared, flow.days])
  return (
    <div className="note">
      {prepared && <p>The weather and flow series are set to {periodText(...prepared)}.</p>}
      {flow && <p>Measured flow: {text(flow.days)}.</p>}
      {both && <p>Choose both periods between {periodText(...both).replace(' to ', ' and ')}.</p>}
    </div>
  )
}
