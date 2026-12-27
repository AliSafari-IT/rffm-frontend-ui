/**
 * Results bundle of a model run, written by `rffm-wetspa bundle`.
 * Format: WetSpa docs, io-spec.md, "Results bundle". The file is only read in the browser.
 */
import type { Gauge, ModelResults, Scores, Variant } from './sampleRuns'

const FORMAT = 'rffm-results'
const SCHEMA = 1
/** Far above a bundle of 20 years of hourly steps; stops a wrong file from freezing the page. */
export const MAX_FILE_BYTES = 50 * 1024 * 1024

/** A problem with the file, worded for the person who opened it. */
export class ResultsFileError extends Error {}

export type Json = Record<string, unknown>

export const isObject = (v: unknown): v is Json =>
  typeof v === 'object' && v !== null && !Array.isArray(v)
export const isNumber = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)

export const damaged = (what: string) =>
  new ResultsFileError(`This results file is incomplete or damaged: ${what}.`)

export function object(parent: Json, key: string): Json {
  const v = parent[key]
  if (!isObject(v)) throw damaged(`“${key}” is missing`)
  return v
}

function number(parent: Json, key: string): number {
  const v = parent[key]
  if (!isNumber(v)) throw damaged(`“${key}” is not a number`)
  return v
}

function series(parent: Json, key: string, length: number): number[] {
  const v = parent[key]
  if (!Array.isArray(v) || !v.every(isNumber)) throw damaged(`“${key}” is not a series of numbers`)
  if (v.length !== length) throw damaged(`“${key}” does not have one value per time step`)
  return v
}

function observed(parent: Json, key: string, length: number): (number | null)[] {
  const v = parent[key]
  if (!Array.isArray(v) || !v.every((x) => x === null || isNumber(x))) {
    throw damaged(`“${key}” is not a series of numbers`)
  }
  if (v.length !== length) throw damaged(`“${key}” does not have one value per time step`)
  return v
}

function times(parent: Json, daily: boolean): string[] {
  const v = parent.time
  const valid = (t: unknown): t is string =>
    typeof t === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}T\d{2}:\d{2}$/.test(t)
  if (!Array.isArray(v) || v.length === 0 || !v.every(valid)) {
    throw damaged('“time” is not a series of dates')
  }
  return v.map((t) => (daily ? t.slice(0, 10) : t.replace('T', ' ')))
}

function scores(data: Json): Scores | undefined {
  if (data.metrics === null || data.metrics === undefined) return undefined
  const m = object(data, 'metrics')
  const s = object(m, 'scores')
  if (typeof m.start !== 'string' || typeof m.end !== 'string') {
    throw damaged('the period of the scores is missing')
  }
  const value = (key: string) => (isNumber(s[key]) ? s[key] : null)
  return {
    start: m.start.slice(0, 10),
    end: m.end.slice(0, 10),
    nse: value('nse'),
    nse_high: value('nse_high'),
    log_nse: value('log_nse'),
    kge: value('kge'),
    pbias: value('pbias'),
    rmse: value('rmse'),
    rmod: value('rmod'),
    am: value('am'),
    am_category: typeof s.am_category === 'string' ? s.am_category : null,
  }
}

/** The gauges of a bundle; a file from an older model has none. */
function gauges(data: Json, length: number): Gauge[] | undefined {
  if (data.gauges === undefined) return undefined
  if (!Array.isArray(data.gauges)) throw damaged('“gauges” is not a list')
  return data.gauges.map((g: unknown) => {
    if (!isObject(g) || typeof g.name !== 'string') throw damaged('a gauge has no name')
    const discharge = object(g, 'discharge')
    return {
      name: g.name,
      subbasin: number(g, 'subbasin'),
      q: series(discharge, 'q_m3s', length),
      observed:
        discharge.q_obs_m3s === undefined ? undefined : observed(discharge, 'q_obs_m3s', length),
      scores: scores(g),
    }
  })
}

/** The results in a bundle's text; throws a ResultsFileError that says what is wrong with it. */
export function parseResults(text: string): ModelResults {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new ResultsFileError('This is not a results file: it is not valid JSON.')
  }
  return readBundle(data)
}

/** The results in a bundle that is already read as JSON, such as one from the API. */
export function readBundle(data: unknown): ModelResults {
  if (isObject(data) && data.format === 'rffm-calibration') {
    throw new ResultsFileError(
      'This is the result of a calibration. See it on the page of that calibration, under Runs.',
    )
  }
  if (!isObject(data) || data.format !== FORMAT) {
    throw new ResultsFileError(
      'This is not a results file. Make one with “rffm-wetspa bundle” from a finished run.',
    )
  }
  if (data.schema !== SCHEMA) {
    throw new ResultsFileError(
      `This results file has format version ${String(data.schema)}, and this page reads version ${SCHEMA}.`,
    )
  }

  const basin = object(data, 'basin')
  const model = object(data, 'model')
  const discharge = object(data, 'discharge')
  const balance = object(data, 'balance_mm')
  if (typeof basin.name !== 'string') throw damaged('the basin has no name')
  if (model.variant !== 'distributed' && model.variant !== 'semi') {
    throw damaged('the model variant is unknown')
  }
  const variant: Variant = model.variant
  const dt = number(data, 'dt_hours')
  if (dt <= 0) throw damaged('“dt_hours” is not a time step')
  const time = times(data, dt % 24 === 0)
  const n = time.length

  return {
    basin: {
      name: basin.name || 'Unnamed basin',
      cells: number(basin, 'cells'),
      subbasins: number(basin, 'subbasins'),
      area_km2: isNumber(basin.area_km2) ? basin.area_km2 : null,
      dt_hours: dt,
    },
    time,
    rain_mm: series(data, 'rain_mm', n),
    observed: discharge.q_obs_m3s === undefined ? undefined : observed(discharge, 'q_obs_m3s', n),
    scores: scores(data),
    gauges: gauges(data, n),
    runs: [
      {
        id: variant,
        label: variant === 'semi' ? 'Semi-distributed' : 'Fully distributed',
        model: 'WetSpa',
        variant,
        series: {
          q: series(discharge, 'q_m3s', n),
          qs: series(discharge, 'qs_m3s', n),
          qi: series(discharge, 'qi_m3s', n),
          qg: series(discharge, 'qg_m3s', n),
        },
        balance_mm: {
          rain: number(balance, 'rain_mm'),
          evapotranspiration: number(balance, 'et_mm'),
          surface_runoff: number(balance, 'surface_runoff_mm'),
          interflow: number(balance, 'interflow_mm'),
          groundwater_flow: number(balance, 'groundwater_flow_mm'),
        },
      },
    ],
  }
}

/** Read a file the user picked. Nothing leaves the browser. */
export async function readResultsFile(file: File): Promise<ModelResults> {
  if (file.size > MAX_FILE_BYTES) {
    throw new ResultsFileError('This file is too large to be a results file (over 50 MB).')
  }
  return parseResults(await file.text())
}
