/** Another weather for an experiment: what the map tool tells (rffm-data-pipeline docs/climate.md). */
import type { components } from './api.generated'
import { damaged, isObject } from './resultsFile'
import { differenceText, numberText, percentText } from './studies'

export type Climate = components['schemas']['Climate']

export type Variable = 'precipitation' | 'pet' | 'temperature'
export const VARIABLES: Record<Variable, { title: string; unit: string }> = {
  precipitation: { title: 'Rainfall', unit: 'mm' },
  pet: { title: 'Potential evapotranspiration', unit: 'mm' },
  temperature: { title: 'Temperature', unit: '°C' },
}

export interface Trend {
  years: number
  first_year: number
  last_year: number
  mean: number
  middle: number
  slope: number
  slope_low: number
  slope_high: number
  sen_slope: number
  mann_kendall_p: number
  residual_correlation: number
  correlation_limit: number
}

interface Amounts {
  precipitation: number
  pet: number
  temperature: number | null
}

/** The present weather of the model, and what can be changed in it. */
export interface WeatherSeries {
  pet: { computed: string | null; choices: string[] }
  temperature: 'table' | 'pet' | null
  snow: boolean
  years: ({ year: number; whole: boolean } & Amounts)[]
  months: ({ month: number } & Amounts)[]
  trends: { precipitation: Trend | null; temperature: Trend | null }
  min_years: number
  normal_years: number
  max_percent: number
  max_degrees: number
  limitations: string[]
}

export type WeatherAnswer =
  { kind: 'series'; series: WeatherSeries } | { kind: 'alternative'; manifest: Climate }

/** Checks the part about the weather as far as the pages depend on it. */
export function readWeather(raw: unknown): WeatherAnswer | undefined {
  if (raw === undefined || raw === null) return undefined
  if (!isObject(raw)) throw damaged('its weather cannot be read')
  if (raw.kind === 'series') {
    const { pet, trends } = raw
    const lists = [raw.years, raw.months, raw.limitations, isObject(pet) && pet.choices]
    if (!isObject(trends) || !lists.every(Array.isArray)) {
      throw damaged('its weather is not complete')
    }
    return { kind: 'series', series: raw as unknown as WeatherSeries }
  }
  const { manifest } = raw
  if (
    !isObject(manifest) ||
    typeof manifest.name !== 'string' ||
    !isObject(manifest.recipe) ||
    !isObject(manifest.trends) ||
    ![manifest.change, manifest.months, manifest.years, manifest.notes].every(Array.isArray)
  ) {
    throw damaged('its weather is not complete')
  }
  return { kind: 'alternative', manifest: manifest as unknown as Climate }
}

export const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

/** What a person gave: one value, or one per month. */
export function givenText(values: unknown, unit: '%' | '°C'): string {
  const list = Array.isArray(values) ? values.map(Number) : []
  const text = (value: number) =>
    value === 0 ? 'no change' : unit === '%' ? percentText(value) : `${differenceText(value)} °C`
  if (list.length === 1) return list[0] === 0 ? 'no change' : `${text(list[0]!)} in every month`
  return list.map((value, i) => `${MONTHS[i]} ${text(value)}`).join(', ')
}

/** The line that detrending removes, in a year. */
export const lineAt = (trend: Trend, year: number) =>
  trend.mean + trend.slope * (year - trend.middle)

/** Of a test. */
export const probability = (p: number) => (p < 0.001 ? 'below 0.001' : numberText(p))
