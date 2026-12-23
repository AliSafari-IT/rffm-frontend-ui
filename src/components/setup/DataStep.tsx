import { Link } from 'react-router'
import { api, folderOf, isActive, type InspectionOptions, type SettingsFile } from '../../data/api'
import { failure } from '../../data/failure'
import { perYear, type Finding, type Inspection, type MonthlyValues } from '../../data/inspection'
import { accepts, toggleAccepted, type Change, type Setup } from '../../data/setup'
import { useAction } from '../../data/useAction'
import type { Basin } from '../../data/useBasins'
import { MonthlyCharts } from './MonthlyCharts'
import { StartCheck } from './StartCheck'

interface Props {
  setup: Setup
  change: Change
  basin: Basin | undefined
  /** The chosen settings file, when a computer has it. */
  file: SettingsFile | undefined
  reload: () => void
}

export function DataStep({ setup, change, basin, file, reload }: Props) {
  const { busy, error, run } = useAction()
  if (!basin && file) {
    return (
      <>
        <h2>Input data of {folderOf(file.path)}</h2>
        <p>They were not checked yet. After the check you see here what is in them.</p>
        <StartCheck key={file.path} file={file} onStarted={reload} />
      </>
    )
  }
  if (!basin) {
    return <p>Choose a basin first. Its rainfall, evaporation and flow then appear here.</p>
  }
  const { path, latest, data, problem } = basin
  const checking = isActive(latest)
  const failed = latest.status === 'failed' || latest.status === 'cancelled'
  const told = latest.error ? failure(latest.error) : null
  const again = () =>
    void run(async () => {
      // The same tables as the last time.
      const { options } = await api.run(latest.id)
      await api.startCheck(path, {
        validation_suffix: (options as InspectionOptions | null)?.validation_suffix ?? null,
      })
      reload()
    })

  return (
    <>
      <h2>Input data of {folderOf(path)}</h2>
      <div className="row-actions">
        {data && <span>Checked on {new Date(data.checked).toLocaleString()}.</span>}
        <button type="button" className="button small" onClick={again} disabled={busy || checking}>
          Check again
        </button>
      </div>
      <div role="status">
        {checking && (
          <p className="note">
            {latest.status === 'running'
              ? 'Your computer is reading the input data now.'
              : latest.needs_newer_runner
                ? 'The check waits for a newer runner. Update the runner on your computer.'
                : 'The check waits. It starts when the runner on your computer is on and has finished its other work.'}
            {data && ' Below you still see the last check.'}
          </p>
        )}
      </div>
      {(error || problem) && (
        <p role="alert" className="error">
          {error || problem}
        </p>
      )}
      {failed && (
        <div className="note">
          <p className="error">
            <strong>The last check did not work.</strong>{' '}
            {told ? told.what : 'It was cancelled. Check again before you go on.'}
          </p>
          {told?.todo && <p>{told.todo}</p>}
          {told && (
            <p>
              <Link to={`/runs/${encodeURIComponent(latest.id)}`}>
                See the technical log of this check
              </Link>
            </p>
          )}
        </div>
      )}
      {data && (
        <>
          <Charts data={data} />
          <h3>What the check found</h3>
          {data.findings.length === 0 && (
            <p className="done">
              No problems. The dates are complete, and every table has the values it needs.
            </p>
          )}
          <ul className="findings">
            {data.findings.map((finding) => (
              <FindingRow
                key={finding.key}
                finding={finding}
                accepted={accepts(setup, data, finding)}
                onToggle={() => change((before) => toggleAccepted(before, data, finding))}
              />
            ))}
          </ul>
        </>
      )}
    </>
  )
}

function FindingRow(props: { finding: Finding; accepted: boolean; onToggle: () => void }) {
  const { finding, accepted, onToggle } = props
  const error = finding.severity === 'error'
  return (
    <li>
      <strong className={error ? 'error' : 'open'}>
        {error ? 'Must be fixed' : 'Look at this'}
      </strong>
      <div>
        <strong>{finding.title}</strong>
        <p>{finding.message}</p>
        {error ? (
          <p className="muted">Repair the file on your computer, then check again.</p>
        ) : (
          <label className="switch">
            <input type="checkbox" checked={accepted} onChange={onToggle} />
            <span>
              I know this and want to go on<span className="sr-only">: {finding.title}</span>
            </span>
          </label>
        )}
      </div>
    </li>
  )
}

function Charts({ data }: { data: Inspection }) {
  if (!data.monthly) {
    return (
      <div className="note">
        <p>
          <strong>There are no charts, because your computer keeps the measured values.</strong> To
          see monthly rainfall, evaporation and flow here, add this line to the settings file of the
          runner, start the runner again, and press “Check again”:
        </p>
        <pre className="code">share_monthly_values = true</pre>
        <p>
          The monthly values are then stored on this website, where you and an admin can see them.
          You can also go on without the charts.
        </p>
      </div>
    )
  }
  return (
    <>
      <MonthlyCharts values={data.monthly} findings={data.findings} />
      <PerYear values={data.monthly} />
    </>
  )
}

function PerYear({ values }: { values: MonthlyValues }) {
  const cell = (v: number | null, digits: number) =>
    v === null ? 'Not complete' : v.toFixed(digits)
  return (
    <details>
      <summary>Show the numbers per year</summary>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Numbers per year">
        <table>
          <thead>
            <tr>
              <th scope="col">Year</th>
              <th scope="col" className="num">
                Rainfall (mm)
              </th>
              <th scope="col" className="num">
                Evaporation (mm)
              </th>
              <th scope="col" className="num">
                Mean flow (m³/s)
              </th>
            </tr>
          </thead>
          <tbody>
            {perYear(values).map((row) => (
              <tr key={row.year}>
                <th scope="row">
                  {row.year}
                  {row.months < 12 && ` (${row.months} ${row.months === 1 ? 'month' : 'months'})`}
                </th>
                <td className="num">{cell(row.precipitation, 0)}</td>
                <td className="num">{cell(row.evaporation, 0)}</td>
                <td className="num">{cell(row.flow, 2)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  )
}
