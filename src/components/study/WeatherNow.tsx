import { differenceText, numberText } from '../../data/studies'
import {
  lineAt,
  MONTHS,
  probability,
  VARIABLES,
  type Trend,
  type WeatherSeries,
} from '../../data/weather'
import { YearlyChart } from './YearlyChart'

/** Below this, a trend is usually not called chance. */
const LEVEL = 0.05
const SHORT = { precipitation: 'rainfall', temperature: 'temperature' } as const
type Name = keyof typeof SHORT

/** What the years say, and what they cannot say. */
function trendText(name: Name, trend: Trend, normal: number): string {
  const what = SHORT[name]
  const chance =
    trend.mann_kendall_p > LEVEL
      ? `This trend of the ${what} can be chance.`
      : `A trend of the ${what} like this is rarely chance.`
  const alike =
    trend.residual_correlation > trend.correlation_limit
      ? ' Years that follow each other are alike here, so the test finds a trend too easily.'
      : ''
  const short =
    trend.years < normal
      ? ` ${trend.years} years are too few to tell a lasting trend from slow natural variation.`
      : ''
  return `${chance}${alike}${short}`
}

/** The record as it is: per year with its trend, and per month. */
export function WeatherNow({ series }: { series: WeatherSeries }) {
  const names = (['precipitation', 'temperature'] as const).filter(
    (name) => name === 'precipitation' || series.temperature,
  )
  const whole = series.years.filter((year) => year.whole)
  const trends = names.flatMap((name) => {
    const trend = series.trends[name]
    return trend ? [{ name, trend }] : []
  })
  return (
    <>
      {whole.length > 1 &&
        names.map((name) => {
          const trend = series.trends[name]
          const { title, unit } = VARIABLES[name]
          return (
            <YearlyChart
              key={name}
              title={title}
              unit={unit}
              values={whole.map((each) => ({ year: each.year, before: each[name] ?? 0 }))}
              line={trend ? (year) => lineAt(trend, year) : undefined}
            />
          )
        })}
      {trends.length > 0 ? (
        <>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Trends">
            <table>
              <caption>Straight-line trend of the whole years, mean of the basin</caption>
              <thead>
                <tr>
                  <th scope="col">What</th>
                  <th scope="col">Years</th>
                  <th scope="col">Change per year</th>
                  <th scope="col">95 % interval</th>
                  <th scope="col">Theil-Sen slope</th>
                  <th scope="col">Mann-Kendall p</th>
                </tr>
              </thead>
              <tbody>
                {trends.map(({ name, trend }) => (
                  <tr key={name}>
                    <th scope="row">
                      {VARIABLES[name].title} <small>{VARIABLES[name].unit}</small>
                    </th>
                    <td>
                      {trend.first_year} to {trend.last_year}
                    </td>
                    <td>{differenceText(trend.slope)}</td>
                    <td>
                      {differenceText(trend.slope_low)} to {differenceText(trend.slope_high)}
                    </td>
                    <td>{differenceText(trend.sen_slope)}</td>
                    <td>{probability(trend.mann_kendall_p)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {trends.map(({ name, trend }) => (
            <p key={name}>{trendText(name, trend, series.normal_years)}</p>
          ))}
        </>
      ) : (
        <p className="muted">
          The record has {whole.length} whole years. A trend needs {series.min_years}.
        </p>
      )}
      <div className="table-wrap" tabIndex={0} role="region" aria-label="Weather per month">
        <table>
          <caption>An average month</caption>
          <thead>
            <tr>
              <th scope="col">Month</th>
              <th scope="col">Rainfall, mm</th>
              <th scope="col">Evapotranspiration, mm</th>
              {series.temperature && <th scope="col">Temperature, °C</th>}
            </tr>
          </thead>
          <tbody>
            {series.months.map((each) => (
              <tr key={each.month}>
                <th scope="row">{MONTHS[each.month - 1]}</th>
                <td>{numberText(each.precipitation)}</td>
                <td>{numberText(each.pet)}</td>
                {series.temperature && (
                  <td>{each.temperature === null ? '–' : numberText(each.temperature)}</td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )
}
