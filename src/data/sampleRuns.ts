/** Sample model results shipped with the site (public/data/sample-runs.json). */

export type Variant = 'distributed' | 'semi'

export interface Run {
  id: string
  label: string
  model: string
  variant: Variant
  /** Discharge at the outlet, m³/s: total and its surface, interflow and groundwater parts. */
  series: { q: number[]; qs: number[]; qi: number[]; qg: number[] }
  /** Totals over the period, mm over the catchment. */
  balance_mm: {
    rain: number
    evapotranspiration: number
    surface_runoff: number
    interflow: number
    groundwater_flow: number
  }
  /** For the semi-distributed run: agreement with the distributed run. */
  vs_distributed?: {
    nse: number
    volume_pct: number
    rmod: number
    am: number
    am_category: string
  }
}

/** Agreement with the observed discharge from `start` to `end`; null where undefined. */
export interface Scores {
  start: string
  end: string
  nse: number | null
  nse_high: number | null
  log_nse: number | null
  kge: number | null
  pbias: number | null
  rmse: number | null
  rmod: number | null
  am: number | null
  am_category: string | null
}

/** Flow at a place inside the basin where it is measured or asked for. */
export interface Gauge {
  name: string
  /** The gauge is at the outlet of this subbasin. */
  subbasin: number
  /** Total simulated discharge, m³/s, one value per step of the results. */
  q: number[]
  observed?: (number | null)[]
  scores?: Scores
}

/** What the results explorer shows: the sample, or a results file the user opened. */
export interface ModelResults {
  basin: {
    name: string
    description?: string
    cells: number
    subbasins: number
    area_km2: number | null
    dt_hours: number
  }
  /** One label per step: YYYY-MM-DD, or YYYY-MM-DD HH:MM for steps shorter than a day. */
  time: string[]
  rain_mm: number[]
  runs: Run[]
  /** Observed discharge at the outlet, m³/s; null where missing. */
  observed?: (number | null)[]
  scores?: Scores
  /** Gauges inside the basin; left out when it has none or the file is from an older model. */
  gauges?: Gauge[]
}

export async function loadSampleRuns(signal?: AbortSignal): Promise<ModelResults> {
  const res = await fetch('/data/sample-runs.json', { signal })
  if (!res.ok) throw new Error(`Could not load the sample results (HTTP ${res.status})`)
  return (await res.json()) as ModelResults
}
