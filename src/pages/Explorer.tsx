import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Hydrograph, type Line } from '../components/Hydrograph'
import { ObservedMissing } from '../components/ObservedMissing'
import { api } from '../data/api'
import { readBundle, readResultsFile, ResultsFileError } from '../data/resultsFile'
import { AM_CLASSES, fixed } from '../data/scores'
import {
  loadSampleRuns,
  type Gauge,
  type ModelResults,
  type Run,
  type Scores,
} from '../data/sampleRuns'

const RUN_COLORS: Record<string, string> = { distributed: '#0b6e99', semi: '#d9822b' }
const COMPONENTS = [
  { key: 'qs', label: 'surface runoff', color: '#2a9d8f' },
  { key: 'qi', label: 'interflow', color: '#8e6bbf' },
  { key: 'qg', label: 'groundwater', color: '#6c757d' },
] as const

const OBSERVED_COLOR = '#17212b'

export function Explorer() {
  const [sample, setSample] = useState<ModelResults | null>(null)
  const [sampleError, setSampleError] = useState<string | null>(null)
  const [opened, setOpened] = useState<{ id: number; name: string; results: ModelResults } | null>(
    null,
  )
  const [fileError, setFileError] = useState<string | null>(null)
  // /explorer?run=<id> shows the results of a run from the Runs page.
  const [search, setSearch] = useSearchParams()
  const runId = search.get('run')
  const [fromRun, setFromRun] = useState<{ id: string; results?: ModelResults; error?: string }>()
  const input = useRef<HTMLInputElement>(null)
  const latestPick = useRef(0)

  useEffect(() => {
    const ctl = new AbortController()
    loadSampleRuns(ctl.signal)
      .then(setSample)
      .catch((e: unknown) => {
        if (!ctl.signal.aborted) setSampleError(e instanceof Error ? e.message : String(e))
      })
    return () => ctl.abort()
  }, [])

  useEffect(() => {
    if (!runId) return
    let left = false
    api
      .runResults(runId)
      .then((bundle) => ({ id: runId, results: readBundle(bundle) }))
      .catch((e: unknown) => ({ id: runId, error: e instanceof Error ? e.message : String(e) }))
      .then((answer) => {
        if (!left) setFromRun(answer)
      })
    return () => {
      left = true
    }
  }, [runId])

  async function openFile(file: File) {
    const pick = ++latestPick.current
    let results: ModelResults | null = null
    let problem: string | null = null
    try {
      results = await readResultsFile(file)
    } catch (e) {
      problem = e instanceof ResultsFileError ? e.message : 'The file could not be read.'
    }
    if (pick !== latestPick.current) return // another file was picked meanwhile
    setFileError(problem && `${file.name}: ${problem}`)
    if (results) setOpened({ id: pick, name: file.name, results })
  }

  const pickFile = () => input.current?.click()

  function backToSample() {
    latestPick.current++
    setOpened(null)
    setFileError(null)
    setSearch({})
  }

  const ofRun = runId !== null && !opened
  const run = ofRun && fromRun?.id === runId ? fromRun : undefined
  const results = opened?.results ?? (ofRun ? run?.results : sample)
  const error = opened ? null : ofRun ? run?.error : sampleError

  return (
    <section className="page">
      <p className="eyebrow">Results explorer</p>
      {results ? (
        <h1>{results.basin.name}</h1>
      ) : (
        <h1>{error ? 'Results explorer' : 'Loading results…'}</h1>
      )}
      {opened ? (
        <p className="lead" role="status">
          Your results from {opened.name}.
        </p>
      ) : ofRun ? (
        <p className="lead">
          <Link to={`/runs/${encodeURIComponent(runId)}`}>Back to the run</Link>
        </p>
      ) : (
        sample?.basin.description && <p className="lead">{sample.basin.description}</p>
      )}

      <div className="open-file">
        <input
          ref={input}
          type="file"
          accept=".json,application/json"
          hidden
          aria-label="Results file"
          onChange={(e) => {
            const file = e.target.files?.[0]
            e.target.value = '' // so that picking the same file again is noticed
            if (file) void openFile(file)
          }}
        />
        <button type="button" className="button small" onClick={pickFile}>
          Open results file
        </button>
        {(opened || ofRun) && (
          <button type="button" className="button small" onClick={backToSample}>
            Back to the sample
          </button>
        )}
        <p>
          View your own run, packed with <code>rffm-wetspa bundle</code>. The file is read in your
          browser and is not uploaded.
        </p>
      </div>
      {fileError && (
        <p role="alert" className="error">
          {fileError}
        </p>
      )}

      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {results && (
        <Results
          key={opened?.id ?? runId ?? 'sample'}
          data={results}
          from={opened ? 'file' : 'run'}
          onOpenFile={opened || ofRun ? undefined : pickFile}
        />
      )}
    </section>
  )
}

function stepText(hours: number): string {
  if (hours === 24) return 'daily'
  if (hours === 1) return 'hourly'
  return `${hours}-hour steps`
}

function Results(props: { data: ModelResults; from: 'file' | 'run'; onOpenFile?: () => void }) {
  const { data, from, onOpenFile } = props
  const [hidden, setHidden] = useState<Record<string, boolean>>({})
  const [components, setComponents] = useState<string>('')
  // The place in the basin that the scores and the chart are about: a gauge, or the outlet.
  const [place, setPlace] = useState<number | null>(null)
  const gauges = data.gauges ?? []
  const gauge = place === null ? undefined : data.gauges?.[place]
  const observed = gauge ? gauge.observed : data.observed
  const scores = gauge ? gauge.scores : data.scores

  const lines = useMemo(() => {
    const out: Line[] = []
    if (observed && !hidden.observed) {
      out.push({
        id: 'observed',
        label: 'Observed',
        values: observed,
        color: OBSERVED_COLOR,
      })
    }
    for (const r of data.runs) {
      if (hidden[r.id]) continue
      out.push({
        id: r.id,
        label: r.label,
        values: gauge?.q ?? r.series.q,
        color: RUN_COLORS[r.id] ?? '#333',
      })
    }
    // Components of a hidden run stay hidden; the choice is kept for when it is shown again.
    // The results hold the parts of the flow at the outlet only.
    const split = gauge ? undefined : data.runs.find((r) => r.id === components && !hidden[r.id])
    if (split) {
      for (const c of COMPONENTS) {
        out.push({
          id: `${split.id}-${c.key}`,
          label: `${split.label}: ${c.label}`,
          values: split.series[c.key],
          color: c.color,
          dashed: true,
        })
      }
    }
    return out
  }, [data, gauge, observed, hidden, components])

  const semi = data.runs.find((r) => r.vs_distributed)
  const step = stepText(data.basin.dt_hours)
  const toggles = [
    ...(observed ? [{ id: 'observed', label: 'Observed', color: OBSERVED_COLOR }] : []),
    ...data.runs.map((r) => ({ id: r.id, label: r.label, color: RUN_COLORS[r.id] })),
  ]

  return (
    <>
      {gauges.length > 0 && (
        <>
          <h2>Places in the basin</h2>
          <PlacesTable outlet={data.scores} gauges={gauges} />
          <div className="controls">
            <label className="select">
              Show the results at
              <select
                value={place ?? ''}
                onChange={(e) => setPlace(e.target.value === '' ? null : Number(e.target.value))}
              >
                <option value="">The outlet of the basin</option>
                {gauges.map((g, i) => (
                  <option key={g.name} value={i}>
                    Gauge {g.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </>
      )}

      {scores && (
        <>
          <h2>Agreement with observed discharge{gauge && ` at gauge ${gauge.name}`}</h2>
          <AggregatedMeasure
            am={scores.am}
            category={scores.am_category}
            rmod={scores.rmod}
            nse={scores.nse}
            pbias={scores.pbias}
          />
        </>
      )}
      {gauge && !scores && (
        <p>
          Gauge {gauge.name} has no scores, because it has no measured flow, or too little of it.
        </p>
      )}

      <dl className="facts">
        {data.basin.area_km2 !== null && (
          <div>
            <dt>Area</dt>
            <dd>{data.basin.area_km2.toLocaleString('en')} km²</dd>
          </div>
        )}
        <div>
          <dt>Grid cells</dt>
          <dd>{data.basin.cells.toLocaleString('en')}</dd>
        </div>
        <div>
          <dt>Subbasins</dt>
          <dd>{data.basin.subbasins}</dd>
        </div>
        <div>
          <dt>Period</dt>
          <dd>
            {data.time[0]} to {data.time[data.time.length - 1]}, {step}
          </dd>
        </div>
      </dl>

      <div className="controls" role="group" aria-label="Chart options">
        <fieldset>
          <legend>Discharge</legend>
          {toggles.map((t) => (
            <label key={t.id}>
              <input
                type="checkbox"
                checked={!hidden[t.id]}
                onChange={(e) => setHidden({ ...hidden, [t.id]: !e.target.checked })}
              />
              <span className="swatch" style={{ background: t.color }} /> {t.label}
            </label>
          ))}
        </fieldset>
        {!gauge && (
          <label className="select">
            Split into flow components
            <select value={components} onChange={(e) => setComponents(e.target.value)}>
              <option value="">No split</option>
              {data.runs.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <Hydrograph
        time={data.time}
        rain={data.rain_mm}
        lines={lines}
        stepName={data.basin.dt_hours === 24 ? 'Day' : 'Time'}
        title={`Rainfall and discharge (${step}) at ${gauge ? `gauge ${gauge.name}` : 'the outlet'} of ${data.basin.name}`}
      />
      {scores && !observed && <ObservedMissing from={from} />}

      {semi?.vs_distributed && (
        <>
          <h2>Agreement between the two runs</h2>
          <p>
            The semi-distributed run follows the fully distributed one closely, with{' '}
            {Math.abs(semi.vs_distributed.volume_pct).toFixed(1)} %{' '}
            {semi.vs_distributed.volume_pct < 0 ? 'less' : 'more'} water over the year. The fully
            distributed run takes the place of observations here.
          </p>
          <AggregatedMeasure
            am={semi.vs_distributed.am}
            category={semi.vs_distributed.am_category}
            rmod={semi.vs_distributed.rmod}
            nse={semi.vs_distributed.nse}
            pbias={semi.vs_distributed.volume_pct}
          />
        </>
      )}

      {onOpenFile && (
        <>
          <h2>Agreement with observed discharge</h2>
          <div className="open-file">
            <button type="button" className="button small" onClick={onOpenFile}>
              Open results file
            </button>
            <p>
              The sample has no observed discharge. Open the results of your own run to see its AM
              and other scores here.
            </p>
          </div>
        </>
      )}

      {scores && (
        <>
          <h2>Other measures of the agreement</h2>
          <ScoresTable scores={scores} />
        </>
      )}

      <h2>Water balance of the whole basin over the period</h2>
      <BalanceTable runs={data.runs} />
    </>
  )
}

/** The fit at the outlet and at every gauge, side by side. */
function PlacesTable({ outlet, gauges }: { outlet?: Scores; gauges: Gauge[] }) {
  const rows = [
    { key: 'outlet', name: 'Outlet of the basin', scores: outlet },
    ...gauges.map((g) => ({
      key: `gauge-${g.name}`,
      name: `Gauge ${g.name} (subbasin ${g.subbasin})`,
      scores: g.scores,
    })),
  ]
  return (
    <div className="table-wrap results">
      <table>
        <caption>Agreement with observed discharge at each place. 1 is perfect.</caption>
        <thead>
          <tr>
            <th scope="col">Place</th>
            <th scope="col" className="num">
              AM
            </th>
            <th scope="col">Class</th>
            <th scope="col" className="num">
              NS
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.name}</th>
              <td className="num">{row.scores ? fixed(row.scores.am, 2) : '–'}</td>
              <td>{row.scores ? (row.scores.am_category ?? '–') : 'no scores'}</td>
              <td className="num">{row.scores ? fixed(row.scores.nse, 2) : '–'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

/** The headline score: AM = (rmod + NS + (1 − |MB|)) / 3. */
function AggregatedMeasure({
  am,
  category,
  rmod,
  nse,
  pbias,
}: {
  am: number | null
  category: string | null
  rmod: number | null
  nse: number | null
  pbias: number | null
}) {
  if (am === null) return null
  const parts = [
    { label: 'Shape and size, rmod', value: rmod },
    { label: 'Nash–Sutcliffe efficiency, NS', value: nse },
    {
      label: 'Volume, 1 − |MB|',
      value: pbias === null ? null : 1 - Math.abs(pbias) / 100,
    },
  ]
  return (
    <section className="am" aria-label="Aggregated measure">
      <p className="am-value">
        <span>Aggregated measure (AM)</span>
        <strong>{fixed(am, 2)}</strong>
        {category && <em>{category}</em>}
      </p>
      <ol className="am-classes" aria-label="Classes of AM">
        {AM_CLASSES.map((c) => (
          <li key={c.name} aria-current={c.name === category || undefined}>
            <span>{c.name}</span> <small>{c.range}</small>
          </li>
        ))}
      </ol>
      <dl className="am-parts">
        {parts.map((p) => (
          <div key={p.label}>
            <dt>{p.label}</dt>
            <dd>{fixed(p.value, 2)}</dd>
          </div>
        ))}
      </dl>
      <p className="am-note">
        AM is the mean of these three parts, and 1 is a perfect fit. It was introduced in{' '}
        <a href="https://doi.org/10.1016/j.jhydrol.2009.04.001">Safari et al. (2012)</a>; the
        classes are also in{' '}
        <a href="https://doi.org/10.1061/(ASCE)HE.1943-5584.0001141">
          Safari &amp; De Smedt (2015)
        </a>
        .
      </p>
    </section>
  )
}

function ScoresTable({ scores }: { scores: Scores }) {
  const bias = scores.pbias
  const rows = [
    ['Nash–Sutcliffe efficiency (NS)', fixed(scores.nse, 2), '1 is perfect'],
    ['NS for high flows (NSH)', fixed(scores.nse_high, 2), 'floods; 1 is perfect'],
    ['NS for low flows (NSL)', fixed(scores.log_nse, 2), 'log flows; 1 is perfect'],
    ['Kling–Gupta efficiency (KGE)', fixed(scores.kge, 2), '1 is perfect'],
    [
      'Volume bias (PBIAS)',
      bias === null ? '–' : `${bias > 0 ? '+' : ''}${fixed(bias, 1)} %`,
      'above 0: too much simulated water',
    ],
    ['Root mean square error', `${fixed(scores.rmse, 3)} m³/s`, '0 is perfect'],
  ]
  return (
    <div className="table-wrap results">
      <table>
        <caption>
          Simulated against observed, {scores.start} to {scores.end}
        </caption>
        <thead>
          <tr>
            <th scope="col">Measure</th>
            <th scope="col" className="num">
              Value
            </th>
            <th scope="col">Reading</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(([name, value, reading]) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              <td className="num">{value}</td>
              <td className="muted">{reading}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const BALANCE_ROWS: { key: keyof Run['balance_mm']; label: string }[] = [
  { key: 'rain', label: 'Rainfall' },
  { key: 'evapotranspiration', label: 'Evapotranspiration' },
  { key: 'surface_runoff', label: 'Surface runoff' },
  { key: 'interflow', label: 'Interflow' },
  { key: 'groundwater_flow', label: 'Groundwater flow' },
]

export function BalanceTable({ runs }: { runs: Run[] }) {
  return (
    <div className="table-wrap results">
      <table>
        <caption className="sr-only">Water balance in mm over the catchment</caption>
        <thead>
          <tr>
            <th scope="col">mm</th>
            {runs.map((r) => (
              <th key={r.id} scope="col" className="num">
                {r.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BALANCE_ROWS.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              {runs.map((r) => (
                <td key={r.id} className="num">
                  {r.balance_mm[row.key].toFixed(1)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
