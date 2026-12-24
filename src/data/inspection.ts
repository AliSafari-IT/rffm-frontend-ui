/** The result of a check of the input data (rffm-wetspa docs/io-spec.md, "Input check"). */
import { damaged, isNumber, isObject, object, ResultsFileError, type Json } from './resultsFile'

export type Table = 'precipitation' | 'evaporation' | 'temperature' | 'flow'

export interface Finding {
  /** The same problem in the same data keeps this key. */
  key: string
  code: string
  severity: 'error' | 'warning'
  title: string
  message: string
  /** null for a problem with a grid */
  table: Table | null
  /** Days, or null when the problem has no dates. */
  start: string | null
  end: string | null
}

export interface InputParameter {
  name: string
  unit: string
  meaning: string
  /** What the settings file of the basin holds now. */
  value: number
  lower: number
  upper: number
  /** Where the range comes from, in words; empty in checks from before the ranges followed the step. */
  rangeSource: string
  /** Searched on a log scale, so its range must stay above zero. */
  log: boolean
  /** One of those that are calibrated by default. */
  calibrated: boolean
}

export interface MonthlyValues {
  /** YYYY-MM */
  months: string[]
  /** null as a whole when the variable is given as grids */
  precipitation: (number | null)[] | null
  evaporation: (number | null)[] | null
  flow: (number | null)[] | null
}

export interface Inspection {
  name: string
  /** When the data was read. */
  checked: string
  fingerprint: string
  /** null when the rainfall table could not be read */
  start: string | null
  end: string | null
  stepHours: number
  rainStations: number
  measuredFlow: boolean
  snow: boolean
  cells: number | null
  subbasins: number | null
  areaKm2: number | null
  parameters: InputParameter[]
  /** The errors first. */
  findings: Finding[]
  /** null when the computer does not share them */
  monthly: MonthlyValues | null
}

const TITLES: Record<string, string> = {
  missing_file: 'A file is missing',
  unreadable_table: 'A table cannot be read',
  unreadable_grid: 'A grid cannot be read',
  dates_missing: 'Dates are missing',
  dates_repeated: 'Dates are repeated',
  dates_out_of_order: 'Dates are out of order',
  periods_differ: 'The tables cover different dates',
  values_missing: 'Values are missing',
  values_negative: 'Values are below zero',
  same_series: 'Two series are the same',
  no_measured_flow: 'There is no measured flow',
  flow_gaps: 'Measured flow has gaps',
  same_value_repeated: 'The same value for many days',
  flow_jump: 'Measured flow changes and stays changed',
  parameter_out_of_range: 'Parameter values are outside their usual range',
}

const TABLES: unknown[] = ['precipitation', 'evaporation', 'temperature', 'flow']

const textOrNull = (v: unknown) => (typeof v === 'string' ? v : null)
const numberOrNull = (v: unknown) => (isNumber(v) ? v : null)
const day = (v: unknown) => textOrNull(v)?.slice(0, 10) ?? null

function finding(v: unknown): Finding {
  if (!isObject(v) || typeof v.message !== 'string') throw damaged('a finding is not complete')
  if (v.severity !== 'error' && v.severity !== 'warning') {
    throw damaged('a finding has no severity')
  }
  return {
    key: [v.code, v.table, v.station, v.start, v.end].map((part) => String(part ?? '')).join('|'),
    code: String(v.code),
    severity: v.severity,
    title: TITLES[String(v.code)] ?? 'Something else was found',
    message: v.message,
    table: TABLES.includes(v.table) ? (v.table as Table) : null,
    start: day(v.start),
    end: day(v.end),
  }
}

function parameter(v: unknown): InputParameter {
  if (
    !isObject(v) ||
    typeof v.name !== 'string' ||
    !isNumber(v.value) ||
    !isNumber(v.lower) ||
    !isNumber(v.upper)
  ) {
    throw damaged('a parameter is not complete')
  }
  return {
    name: v.name,
    unit: textOrNull(v.unit) ?? '',
    meaning: textOrNull(v.meaning) ?? '',
    value: v.value,
    lower: v.lower,
    upper: v.upper,
    rangeSource: textOrNull(v.range_source) ?? '',
    log: v.log === true,
    calibrated: v.calibrated === true,
  }
}

function monthly(v: Json): MonthlyValues {
  const months = v.months
  if (!Array.isArray(months) || !months.every((m) => typeof m === 'string')) {
    throw damaged('the months are missing')
  }
  const series = (key: string) => {
    const values = v[key]
    if (values === null || values === undefined) return null
    if (!Array.isArray(values) || values.length !== months.length) {
      throw damaged(`“${key}” does not have one value for each month`)
    }
    return values.map(numberOrNull)
  }
  return {
    months,
    precipitation: series('precipitation_mm'),
    evaporation: series('evaporation_mm'),
    flow: series('flow_m3s'),
  }
}

export function readInspection(data: unknown): Inspection {
  if (!isObject(data) || data.format !== 'rffm-inspection') {
    throw new ResultsFileError('This is not a check of input data.')
  }
  if (data.schema !== 1) {
    throw new ResultsFileError(
      `This check has format version ${String(data.schema)}, and this page reads version 1.`,
    )
  }
  const basin = object(data, 'basin')
  const grid = isObject(basin.grid) ? basin.grid : {}
  const { created, fingerprint, findings, parameters } = data
  if (typeof created !== 'string') throw damaged('“created” is missing')
  if (typeof fingerprint !== 'string') throw damaged('“fingerprint” is missing')
  if (!Array.isArray(findings)) throw damaged('“findings” is missing')
  if (!Array.isArray(parameters)) throw damaged('“parameters” is missing')
  if (!isNumber(basin.dt_hours)) throw damaged('“dt_hours” is missing')
  return {
    name: textOrNull(basin.name) ?? '',
    checked: created,
    fingerprint,
    start: day(basin.start),
    end: day(basin.end),
    stepHours: basin.dt_hours,
    rainStations: numberOrNull(object(basin, 'stations').precipitation) ?? 0,
    measuredFlow: basin.measured_flow === true,
    snow: basin.snow === true,
    cells: numberOrNull(grid.cells),
    subbasins: numberOrNull(grid.subbasins),
    areaKm2: numberOrNull(grid.area_km2),
    parameters: parameters.map(parameter),
    findings: findings.map(finding),
    monthly: isObject(data.monthly) ? monthly(data.monthly) : null,
  }
}

export interface YearRow {
  year: string
  /** Fewer than 12 when the record starts or ends in this year. */
  months: number
  /** Totals, and the mean flow; null when a month has no value. */
  precipitation: number | null
  evaporation: number | null
  flow: number | null
}

export function perYear(values: MonthlyValues): YearRow[] {
  const years = [...new Set(values.months.map((m) => m.slice(0, 4)))]
  return years.map((year) => {
    const at = values.months.flatMap((m, i) => (m.startsWith(year) ? [i] : []))
    const total = (series: (number | null)[] | null) => {
      let sum = 0
      for (const i of at) {
        const v = series?.[i] ?? null
        if (v === null) return null
        sum += v
      }
      return sum
    }
    const flow = total(values.flow)
    return {
      year,
      months: at.length,
      precipitation: total(values.precipitation),
      evaporation: total(values.evaporation),
      flow: flow === null ? null : flow / at.length,
    }
  })
}

/** “mm/step” as “mm per day” or “mm per hour”, for the step of the basin. */
export function unitPerStep(unit: string, hours: number): string {
  const step = hours === 24 ? 'day' : hours === 1 ? 'hour' : `${hours} hours`
  if (unit === '1/step') return `part per ${step}`
  return unit.replace('/step', ` per ${step}`)
}

export function stepName(hours: number): string {
  if (hours === 24) return '1 day'
  return hours === 1 ? '1 hour' : `${hours} hours`
}
