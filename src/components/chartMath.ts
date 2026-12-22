/** Round tick values from 0 to at least `max`. */
export function niceTicks(max: number, count = 5): number[] {
  if (!(max > 0)) return [0, 1]
  const raw = max / count
  const mag = 10 ** Math.floor(Math.log10(raw))
  const step = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((s) => s >= raw) ?? 10 * mag
  const ticks: number[] = []
  for (let v = 0; v < max + step * 0.999; v += step) ticks.push(Number(v.toPrecision(12)))
  return ticks
}

/** Largest value of the series, 0 for none; safe for series too long to spread into Math.max. */
export function maxOf(series: (number | null)[][]): number {
  let max = 0
  for (const values of series) for (const v of values) if (v !== null && v > max) max = v
  return max
}

/** SVG path through the points (x(i), y(v)), broken where a value is missing. */
export function linePath(
  values: (number | null)[],
  x: (i: number) => number,
  y: (v: number) => number,
) {
  let path = ''
  let pen = 'M'
  values.forEach((v, i) => {
    if (v === null) {
      pen = 'M'
      return
    }
    // A value between two missing ones has no line to be part of: draw it as a dot.
    const alone = pen === 'M' && (values[i + 1] ?? null) === null
    path += `${pen}${x(i).toFixed(1)},${y(v).toFixed(1)}${alone ? 'h0.1' : ''}`
    pen = 'L'
  })
  return path
}

/**
 * Indices of the values to draw when a series has more steps than the chart has pixels: the
 * lowest and highest of each of `columns` equal parts, so that no peak is lost.
 */
export function thin(values: (number | null)[], columns: number): number[] {
  const n = values.length
  if (n <= columns * 2) return values.map((_, i) => i)
  const keep: number[] = []
  for (let c = 0; c < columns; c++) {
    const from = Math.floor((c * n) / columns)
    const to = Math.floor(((c + 1) * n) / columns)
    let low = -1
    let high = -1
    let gap = -1
    for (let i = from; i < to; i++) {
      const v = values[i] ?? null
      if (v === null) {
        gap = i
        continue
      }
      if (low < 0 || v < (values[low] as number)) low = i
      if (high < 0 || v > (values[high] as number)) high = i
    }
    // A part with only missing values keeps one of them, so the line breaks there.
    const picked = low < 0 ? [gap] : low === high ? [low] : [low, high]
    keep.push(...picked.sort((a, b) => a - b))
  }
  return keep
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Labels of the time axis: days, months or years, whichever gives at most `max` of them. */
export function timeTicks(time: string[], max = 13): { i: number; label: string }[] {
  const starts = (length: number) =>
    time.flatMap((t, i) =>
      i > 0 && t.slice(0, length) !== time[i - 1]?.slice(0, length) ? [i] : [],
    )
  const at = (i: number) => time[i] ?? ''
  const month = (i: number) => Number(at(i).slice(5, 7))
  const year = (i: number) => Number(at(i).slice(0, 4))
  const monthName = (i: number) => MONTHS[month(i) - 1] ?? ''

  const months = starts(7)
  // A monthly series has no days to name.
  const daily = months.length < 2 && at(0).length >= 10
  let picked: number[]
  let label: (i: number) => string
  if (daily) {
    const days = starts(10)
    const every = Math.ceil((days.length + 1) / max)
    picked = days.filter((_, k) => (k + 1) % every === 0)
    label = (i) => `${Number(at(i).slice(8, 10))} ${monthName(i)}`
  } else {
    const step = [1, 3, 6].find((s) => months.filter((i) => (month(i) - 1) % s === 0).length < max)
    if (step) {
      picked = months.filter((i) => (month(i) - 1) % step === 0)
      label = (i) => `${monthName(i)}${month(i) === 1 ? ` ${year(i)}` : ''}`
    } else {
      const years = starts(4)
      const every = [1, 2, 5, 10, 20, 50].find((s) => years.length / s < max) ?? 100
      picked = years.filter((i) => year(i) % every === 0)
      label = (i) => String(year(i))
    }
  }
  const ticks = picked.map((i) => ({ i, label: label(i) }))
  // The first step names the year, unless the next label is too close.
  const first = ticks[0]
  if (time.length && (!first || first.i >= time.length / max)) {
    const day = daily ? `${Number(at(0).slice(8, 10))} ` : ''
    ticks.unshift({ i: 0, label: `${day}${monthName(0)} ${year(0)}` })
  }
  return ticks
}
