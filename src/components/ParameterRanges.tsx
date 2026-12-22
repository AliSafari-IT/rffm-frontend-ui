import { endOfRange, isLog, shareOfRange } from '../data/ranges'
import { RangeDot } from './RangeDot'

const short = (value: number) => String(Number(value.toPrecision(3)))

export interface BestValue {
  name: string
  value: number
  range: [number, number]
}

/** Each best value inside its range. */
export function ParameterRanges({ values }: { values: BestValue[] }) {
  return (
    <ul className="best-values">
      {values.map(({ name, value, range }) => {
        const end = endOfRange(shareOfRange(value, range, isLog(name)))
        return (
          <li key={name}>
            <strong>{name}</strong>
            <RangeDot value={value} range={range} log={isLog(name)} />
            <span className="num">{short(value)}</span>
            {end && <small className="open">At the {end} value that you allowed</small>}
          </li>
        )
      })}
    </ul>
  )
}
