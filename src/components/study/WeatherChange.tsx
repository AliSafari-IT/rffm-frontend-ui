import { differenceText, numberText, percentText } from '../../data/studies'
import { givenText, MONTHS, probability, VARIABLES, type Climate } from '../../data/weather'
import { YearlyChart } from './YearlyChart'

const FOLLOWS: Record<string, string> = {
  recompute: 'Potential evapotranspiration was calculated again from the changed temperatures.',
  ratio:
    'The measured evapotranspiration follows the temperature, by the ratio of Oudin’s formula per month.',
  percent: 'Potential evapotranspiration was changed by a percentage',
  unchanged: 'Potential evapotranspiration stays as it was.',
}

/** What was done to the weather. What it is not stands first in line. */
function Kind({ climate: { kind, recipe, trends } }: { climate: Climate }) {
  if (kind === 'detrended') {
    return (
      <>
        <p>
          <strong>The record without its trend</strong>, at the level of {String(recipe.reference)}.
          A test of sensitivity, and not the weather of a world without climate change.
        </p>
        <ul>
          {(['precipitation', 'temperature'] as const).flatMap((name) => {
            const trend = trends[name]
            if (!trend) return []
            const { title, unit } = VARIABLES[name]
            return (
              <li key={name}>
                {title}: {differenceText(trend.slope)} {unit} per year was removed (95 % interval{' '}
                {differenceText(trend.slope_low)} to {differenceText(trend.slope_high)},
                Mann-Kendall p {probability(trend.mann_kendall_p)}).
              </li>
            )
          })}
        </ul>
      </>
    )
  }
  return (
    <>
      <p>
        <strong>A change that a person gave.</strong> A test of sensitivity, and not a projection of
        a climate model.
      </p>
      <ul>
        <li>Rainfall: {givenText(recipe.precipitation, '%')}</li>
        <li>Temperature: {givenText(recipe.temperature, '°C')}</li>
      </ul>
    </>
  )
}

/** What an alternative changed in the weather of the model. */
export function WeatherChange({ climate }: { climate: Climate }) {
  const { recipe, change, months, years, notes } = climate
  const how = String(recipe.pet)
  const whole = years.filter((year) => year.whole)
  const moved = (['precipitation', 'pet', 'temperature'] as const).filter((name) =>
    change.some((each) => each.variable === name && each.difference !== 0),
  )
  const shown = moved.length ? moved : (['precipitation'] as const)
  return (
    <>
      <Kind climate={climate} />
      <p>
        {FOLLOWS[how] ?? how}
        {how === 'percent' && `: ${givenText(recipe.pet_percent, '%')}.`}
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Weather of the basin">
        <table>
          <caption>Weather of the basin, mean of the whole record</caption>
          <thead>
            <tr>
              <th scope="col">What</th>
              <th scope="col">Now</th>
              <th scope="col">In the alternative</th>
            </tr>
          </thead>
          <tbody>
            {change.map((each) => (
              <tr key={each.variable}>
                <th scope="row">
                  {VARIABLES[each.variable].title}{' '}
                  <small>{each.unit === 'mm/year' ? 'mm per year' : each.unit}</small>
                </th>
                <td>{numberText(each.before)}</td>
                <td>
                  {numberText(each.after)}{' '}
                  <small>
                    {each.difference === 0
                      ? 'the same'
                      : each.percent === null
                        ? differenceText(each.difference)
                        : percentText(each.percent)}
                  </small>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notes.length > 0 && (
        <ul className="muted">
          {notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      <details>
        <summary>Per year and per month</summary>
        {whole.length > 1 &&
          shown.map((name) => (
            <YearlyChart
              key={name}
              title={VARIABLES[name].title}
              unit={VARIABLES[name].unit}
              values={whole.map((each) => ({
                year: each.year,
                before: each[`${name}_before`] ?? 0,
                after: each[`${name}_after`] ?? 0,
              }))}
            />
          ))}
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Change per month">
          <table>
            <caption>An average month, now and in the alternative</caption>
            <thead>
              <tr>
                <th scope="col">Month</th>
                {shown.map((name) => (
                  <th key={name} scope="col">
                    {VARIABLES[name].title} <small>{VARIABLES[name].unit}</small>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {months.map((each) => (
                <tr key={each.month}>
                  <th scope="row">{MONTHS[each.month - 1]}</th>
                  {shown.map((name) => (
                    <td key={name}>
                      {numberText(each[`${name}_before`] ?? 0)} →{' '}
                      {numberText(each[`${name}_after`] ?? 0)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
