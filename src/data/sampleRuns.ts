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
  vs_distributed?: { nse: number; volume_pct: number }
}

export interface SampleRuns {
  basin: {
    name: string
    description: string
    cells: number
    subbasins: number
    area_km2: number
    dt_hours: number
  }
  time: string[]
  rain_mm: number[]
  runs: Run[]
}

export async function loadSampleRuns(signal?: AbortSignal): Promise<SampleRuns> {
  const res = await fetch('/data/sample-runs.json', { signal })
  if (!res.ok) throw new Error(`Could not load the sample results (HTTP ${res.status})`)
  return (await res.json()) as SampleRuns
}
