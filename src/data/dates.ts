/** Days as YYYY-MM-DD, which sort like the dates themselves. */

const DAY_MS = 24 * 60 * 60 * 1000

export const isDay = (text: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text) &&
  !Number.isNaN(Date.parse(text)) &&
  // Date.parse can turn 29 February of a common year into 1 March.
  addDays(text, 0) === text

export const addDays = (day: string, n: number) =>
  new Date(Date.parse(day) + n * DAY_MS).toISOString().slice(0, 10)

export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)

export const dayText = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  })

export const periodText = (from: string, to: string) => `${dayText(from)} to ${dayText(to)}`

/** For something that a person watches: 45 s, 3 min 05 s. */
export function clockText(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds))
  if (whole < 60) return `${whole} s`
  if (whole >= 3600) return durationText(whole)
  return `${Math.floor(whole / 60)} min ${String(whole % 60).padStart(2, '0')} s`
}

/** For a moment in the past: 20 s ago. After an hour the moment itself. */
export function agoText(moment: string, now: number): string {
  const seconds = Math.max(0, (now - Date.parse(moment)) / 1000)
  return seconds < 3600 ? `${clockText(seconds)} ago` : new Date(moment).toLocaleString()
}

export function durationText(seconds: number): string {
  if (seconds < 90 * 60) return `${Math.max(1, Math.round(seconds / 60))} min`
  if (seconds < 48 * 3600) return `${(seconds / 3600).toFixed(1)} hours`
  return `${(seconds / 86400).toFixed(1)} days`
}
