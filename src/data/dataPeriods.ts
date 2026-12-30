/** Which days the measured series of a map project cover. */
import { isDay } from './dates'
import { shownValue, type MapProjectState } from './mapSteps'

export type Days = [first: string, last: string]

export interface SeriesDays {
  /** The chosen files. days: undefined when no whole day with data was found in the file. */
  weather: { name: string; days: Days | undefined }[]
  flow: { name: string; days: Days | undefined } | undefined
  /** What the step with the series was told to make. */
  prepared: Days | undefined
}

const WEATHER = [
  ['forcing.precipitation.series', 'Rainfall'],
  ['forcing.pet.series', 'Evapotranspiration'],
  ['forcing.temperature.series', 'Temperature'],
] as const

/** `typed` holds the choices that are not sent yet. */
export function seriesDays(
  project: MapProjectState,
  typed: Record<string, string> = {},
): SeriesDays {
  const options = project.steps.find((step) => step.name === 'forcing')?.options ?? []
  const valueOf = (key: string) =>
    typed[key] ?? shownValue(options.find((option) => option.key === key)?.value ?? null)
  const of = (key: string, name: string) => {
    const file = valueOf(key)
    return file ? [{ name, days: project.series?.[file] }] : []
  }
  const [start, end] = [valueOf('forcing.start'), valueOf('forcing.end')]
  return {
    weather: WEATHER.flatMap(([key, name]) => of(key, name)),
    flow: of('forcing.discharge.0.series', 'Measured flow')[0],
    prepared: isDay(start) && isDay(end) && start <= end ? [start, end] : undefined,
  }
}

/** The days that all have. undefined: none, or one of them is not known. */
export function commonDays(all: (Days | undefined)[]): Days | undefined {
  const known = all.filter((days) => days !== undefined)
  if (known.length === 0 || known.length < all.length) return undefined
  const first = known
    .map((days) => days[0])
    .sort()
    .at(-1)!
  const last = known.map((days) => days[1]).sort()[0]!
  return first <= last ? [first, last] : undefined
}
