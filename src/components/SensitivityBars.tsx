import { meaning } from '../data/parameters'

const short = (value: number) => String(Number(value.toPrecision(3)))

/** The parameters, the most important first. */
export function SensitivityBars({ data }: { data: { name: string; effect: number | null }[] }) {
  const largest = Math.max(...data.map((p) => p.effect ?? 0), 0)
  return (
    <>
      <p>
        How much AM changes, on average, when a parameter moves through its range. The most
        important parameter is first.
      </p>
      <ol className="ranking">
        {data.map((p) => (
          <li key={p.name}>
            <span>
              <code>{p.name}</code>
              <small className="meaning">{meaning(p.name)}</small>
            </span>
            <span className="bar" aria-hidden="true">
              <span style={{ width: `${largest ? ((p.effect ?? 0) / largest) * 100 : 0}%` }} />
            </span>
            <span className="num">{p.effect === null ? '–' : short(p.effect)}</span>
          </li>
        ))}
      </ol>
    </>
  )
}
