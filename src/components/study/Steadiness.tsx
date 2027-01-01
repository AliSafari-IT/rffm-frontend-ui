import { differenceText, numberText, probabilityText, type Analysis } from '../../data/studies'

type Row = NonNullable<Analysis['statistics']>[number]

const MEASURES: Record<Row['measure'], string> = {
  annual_maximum: 'Highest flow of a year',
  annual_volume: 'Volume of a year',
  flood_peak: 'Peak of a flood',
  flood_volume: 'Volume of a flood',
}

/** Volumes are in m³, which makes long numbers. */
const scaled = (row: Row, value: number) => differenceText(row.unit === 'm3' ? value / 1e6 : value)
const unitOf = (row: Row) => (row.unit === 'm3' ? 'million m³' : 'm³/s')

/** Whether the effect at one place comes back every year, or comes from a few years. */
export function Steadiness(props: { analysis: Analysis; place: string; position: number }) {
  const { analysis, place, position } = props
  const rows = (analysis.statistics ?? []).filter(
    (row) => row.place === place && row.position === position,
  )
  if (rows.length === 0) return null
  const tests = analysis.statistics?.filter((row) => row.wilcoxon_p !== null).length ?? 0
  const notes = [...new Set(rows.flatMap((row) => (row.refused ? [row.refused] : row.cautions)))]
  const title = analysis.runs[position]?.title ?? ''
  return (
    <>
      <h3>Is the effect steady?</h3>
      <p>
        Each pair is one year or flood, in the baseline and in the alternative. The model gives the
        same answer every time, so a small p-value does not say that an effect is real, large, or
        that the model is right. It says that the effect goes the same way in most of these years.
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="How steady the effect is">
        <table>
          <caption>{title}: difference from the baseline over all years and floods</caption>
          <thead>
            <tr>
              <th scope="col">Measure</th>
              <th scope="col">Pairs</th>
              <th scope="col">Average difference</th>
              <th scope="col">95 % interval of the average</th>
              <th scope="col">Effect size</th>
              <th scope="col">p-value, corrected</th>
              <th scope="col">Note</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.measure}>
                <th scope="row">
                  {MEASURES[row.measure]} <small>{unitOf(row)}</small>
                </th>
                <td>
                  {row.pairs}
                  <br />
                  <small>
                    {row.higher} higher, {row.lower} lower
                  </small>
                </td>
                <td>{row.mean === null ? '–' : scaled(row, row.mean)}</td>
                <td>
                  {row.interval
                    ? row.interval.map((value) => scaled(row, value)).join(' to ')
                    : '–'}
                </td>
                <td>{row.effect_size === null ? '–' : numberText(row.effect_size)}</td>
                <td>{probabilityText(row.wilcoxon_p_holm)}</td>
                <td>
                  {(row.refused ? [row.refused] : row.cautions)
                    .map((text) => notes.indexOf(text) + 1)
                    .join(', ') || '–'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {notes.length > 0 && (
        <ol className="muted">
          {notes.map((text) => (
            <li key={text}>{text}.</li>
          ))}
        </ol>
      )}
      <details>
        <summary>Both tests, and how they were done</summary>
        <p>
          The effect size is the average difference in standard deviations of the differences. The
          p-value above is of the signed-rank test of Wilcoxon, corrected by Holm for the {tests}{' '}
          tests of this comparison. The paired t-test is rough where the differences do not have a
          normal distribution.
        </p>
        <div className="table-wrap" tabIndex={0} role="region" aria-label="Both tests">
          <table>
            <caption>{title}: p-values, and the conditions of the tests</caption>
            <thead>
              <tr>
                <th scope="col">Measure</th>
                <th scope="col">Wilcoxon</th>
                <th scope="col">Wilcoxon, corrected</th>
                <th scope="col">Paired t-test</th>
                <th scope="col">Paired t-test, corrected</th>
                <th scope="col">Normal distribution (Shapiro–Wilk)</th>
                <th scope="col">Correlation with the pair before</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.measure}>
                  <th scope="row">{MEASURES[row.measure]}</th>
                  <td>{probabilityText(row.wilcoxon_p)}</td>
                  <td>{probabilityText(row.wilcoxon_p_holm)}</td>
                  <td>{probabilityText(row.t_test_p)}</td>
                  <td>{probabilityText(row.t_test_p_holm)}</td>
                  <td>{probabilityText(row.normality_p)}</td>
                  <td>
                    {row.correlation === null || row.correlation_limit === null ? (
                      '–'
                    ) : (
                      <>
                        {numberText(row.correlation)}
                        <br />
                        <small>too high above {numberText(row.correlation_limit)}</small>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  )
}
