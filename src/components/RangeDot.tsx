import { shareOfRange } from '../data/ranges'

/** A line for the range of a parameter, with a dot at the value. */
export function RangeDot(props: { value: number; range: [number, number]; log: boolean }) {
  const { value, range, log } = props
  return (
    <span
      className="range-dot"
      role="img"
      aria-label={`${value} between ${range[0]} and ${range[1]}`}
    >
      <span style={{ left: `${shareOfRange(value, range, log) * 100}%` }} />
    </span>
  )
}
