import { differenceText, numberText, percentText, type Analysis } from '../../data/studies'

type Crossed = NonNullable<Analysis['crossed']>[number]
type Measure = Crossed['places'][number]['measures'][number]

const LABELS: [measure: string, label: string][] = [
  ['max_m3s', 'Highest flow'],
  ['annual_maximum', 'Highest flow of a year, average'],
  ['flood_peak', 'Peak of a flood, average'],
  ['flood_volume', 'Volume of a flood, average'],
  ['volume_m3', 'Volume of the whole period'],
  ['floods_per_year', 'Floods per year'],
]
const UNITS: Record<string, string> = { 'm3/s': 'm³/s', m3: 'million m³', '1/a': '' }

const scaled = (measure: Measure, value: number) => (measure.unit === 'm3' ? value / 1e6 : value)

function Effect({ measure, of }: { measure: Measure; of: Measure['combined'] }) {
  if (!of) return <td className="muted">unknown</td>
  return (
    <td>
      {differenceText(scaled(measure, of.value))}
      {of.percent !== null && (
        <>
          <br />
          <small>{percentText(of.percent)}</small>
        </>
      )}
    </td>
  )
}

/** What the land cover does, what the weather does, and what both do beyond their sum. */
export function Crossing({ analysis, place }: { analysis: Analysis; place: string }) {
  return analysis.crossed?.map((each) => {
    const title = each.both.title ?? ''
    const found = each.places.find(({ name }) => name === place)?.measures ?? []
    const rows = LABELS.flatMap(([name, label]) => {
      const measure = found.find((one) => one.measure === name)
      return measure ? [{ label, measure }] : []
    })
    return (
      <section key={title} aria-label={`Land cover and weather: ${title}`}>
        <h3>Land cover and weather: {title}</h3>
        <p>
          The interaction is what both changes do together beyond the sum of the two single effects.
          Percentages are of the baseline, so they add up.
        </p>
        {each.controlled !== true && (
          <p className="note">
            Not every run here is known to be a fair comparison, so these effects cannot be ascribed
            to the land cover or the weather.
          </p>
        )}
        {each.unavailable.map((text) => (
          <p key={text} className="note">
            {text}.
          </p>
        ))}
        {rows.length > 0 && (
          <>
            <div
              className="table-wrap"
              tabIndex={0}
              role="region"
              aria-label={`Effects of ${title}`}
            >
              <table>
                <caption>Effect of each change alone, and of both</caption>
                <thead>
                  <tr>
                    <th scope="col">Measure</th>
                    <th scope="col">Baseline</th>
                    <th scope="col">Only the land cover</th>
                    <th scope="col">Only the weather</th>
                    <th scope="col">Both</th>
                    <th scope="col">Interaction</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ label, measure }) => (
                    <tr key={label}>
                      <th scope="row">
                        {label} <small>{UNITS[measure.unit] ?? measure.unit}</small>
                      </th>
                      <td>{numberText(scaled(measure, measure.baseline))}</td>
                      <Effect measure={measure} of={measure.land_cover} />
                      <Effect measure={measure} of={measure.weather} />
                      <Effect measure={measure} of={measure.combined} />
                      <Effect measure={measure} of={measure.interaction} />
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <details>
              <summary>Does the effect of one depend on the other?</summary>
              <div
                className="table-wrap"
                tabIndex={0}
                role="region"
                aria-label={`Effects of ${title} in both states`}
              >
                <table>
                  <caption>The same effect in both states of the other change</caption>
                  <thead>
                    <tr>
                      <th scope="col">Measure</th>
                      <th scope="col">Land cover, present weather</th>
                      <th scope="col">Land cover, other weather</th>
                      <th scope="col">Weather, present land cover</th>
                      <th scope="col">Weather, other land cover</th>
                      <th scope="col">Interaction of each year or flood</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ label, measure }) => (
                      <tr key={label}>
                        <th scope="row">
                          {label} <small>{UNITS[measure.unit] ?? measure.unit}</small>
                        </th>
                        <Effect measure={measure} of={measure.land_cover} />
                        <Effect measure={measure} of={measure.land_cover_in_other_weather} />
                        <Effect measure={measure} of={measure.weather} />
                        <Effect measure={measure} of={measure.weather_with_other_land_cover} />
                        <Pairs measure={measure} />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          </>
        )}
      </section>
    )
  })
}

function Pairs({ measure }: { measure: Measure }) {
  const pairs = measure.interaction_pairs
  if (!pairs) return <td>–</td>
  return (
    <td>
      above 0 in {pairs.higher} of {pairs.pairs}, below in {pairs.lower}
      <br />
      <small>
        {pairs.interval
          ? `average ${pairs.interval.map((v) => differenceText(scaled(measure, v))).join(' to ')} (95 %)`
          : pairs.refused}
      </small>
    </td>
  )
}
