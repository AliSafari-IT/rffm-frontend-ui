import { useState } from 'react'
import {
  ROLES,
  STATUS_TEXTS,
  type Evaluation,
  type Observation,
  type PlaceValidation,
} from '../../data/measured'
import { momentText, numberText, percentText, pointTitle, shiftText } from '../../data/studies'

const FEW = 10
const number = (value: number | null) =>
  value === null ? 'unknown' : numberText(value).replace('-', '−')
const percent = (value: number | null) => (value === null ? 'unknown' : percentText(value))
const size = (value: number | null, unit: string) =>
  value === null ? '' : ` (size ${numberText(value)} ${unit})`

/** How well the baseline follows measured flow, at every place of the experiment. */
export function Validation({ places }: { places: PlaceValidation[] }) {
  return (
    <>
      <p className="muted">
        Calculated from the run of the baseline. These are scores and not a verdict: which score is
        good enough depends on your question.
      </p>
      <div className="table-wrap">
        <table>
          <caption>What is known about the baseline at each place</caption>
          <thead>
            <tr>
              <th scope="col">Place</th>
              <th scope="col">State</th>
            </tr>
          </thead>
          <tbody>
            {places.map((place) => (
              <tr key={place.name}>
                <th scope="row">{pointTitle(place)}</th>
                <td>{STATUS_TEXTS[place.status]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {places.flatMap((place) =>
        place.observations.map(({ observation, problem, evaluation }) => (
          <article key={observation.id} className="measured-place">
            <h3>{observation.title}</h3>
            <p className="muted">
              {pointTitle(place)} · {ROLES[observation.role][0]} · {observation.source}
            </p>
            {evaluation ? (
              <Scores {...{ evaluation, observation }} />
            ) : (
              <p className="note">
                <strong>It was not used.</strong> {problem}
              </p>
            )}
          </article>
        )),
      )}
    </>
  )
}

function rowsOf({ scores, volume, floods, annual_maxima: annual }: Evaluation) {
  return [
    ['Nash-Sutcliffe efficiency (NSE)', number(scores.nse)],
    ['NSE of low flow', number(scores.log_nse)],
    ['Kling-Gupta efficiency (KGE)', number(scores.kge)],
    [
      'Its parts: correlation, variability, bias',
      [scores.kge_correlation, scores.kge_variability, scores.kge_bias].map(number).join(', '),
    ],
    ['Volume', percent(volume.percent)],
    ['Root mean square error', `${numberText(scores.rmse_m3s)} m³/s`],
    ['Measured floods that the model has too', `${floods.found} of ${floods.measured}`],
    ['Floods of the model that were not measured', String(floods.only_calculated)],
    [
      'Flood peak, median error',
      percent(floods.peak_percent_median) + size(floods.peak_percent_median_size, '%'),
    ],
    [
      'Time of the peak, median error',
      (floods.late_hours_median === null ? 'unknown' : shiftText(floods.late_hours_median)) +
        size(floods.late_hours_median_size, 'h'),
    ],
    [
      'Flood volume, median error',
      percent(floods.volume_percent_median) + size(floods.volume_percent_median_size, '%'),
    ],
    [
      `Average yearly maximum, ${annual.years.length} whole water years`,
      percent(annual.mean_m3s?.percent ?? null),
    ],
  ] as const
}

function Scores(props: { evaluation: Evaluation; observation: Observation }) {
  const { evaluation, observation } = props
  const [all, setAll] = useState(false)
  const { floods } = evaluation
  const shown = all ? floods.windows : floods.windows.slice(0, FEW)
  return (
    <>
      <p>
        {momentText(evaluation.start)} to {momentText(evaluation.end)}, in steps of{' '}
        {numberText(evaluation.step_hours)} h.{' '}
        {evaluation.missing_percent > 0 &&
          `${numberText(evaluation.missing_percent)} % has no measurement. `}
        A flood is above {numberText(floods.threshold_m3s)} m³/s.
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label={`${observation.title}`}>
        <table>
          <caption>
            The model against the measurements. Above zero: too high, or too late. A size is without
            the sign.
          </caption>
          <tbody>
            {rowsOf(evaluation).map(([label, text]) => (
              <tr key={label}>
                <th scope="row">{label}</th>
                <td>{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {floods.windows.length > 0 && (
        <details>
          <summary>Every flood</summary>
          <div className="table-wrap" tabIndex={0} role="region" aria-label="Measured floods">
            <table>
              <caption>Peaks in m³/s</caption>
              <thead>
                <tr>
                  {['Flood', 'Measured', 'Model', 'Difference', 'Time of the peak'].map((head) => (
                    <th key={head} scope="col">
                      {head}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {shown.map((flood) => (
                  <tr key={flood.start}>
                    <th scope="row">{momentText(flood.start)}</th>
                    <td>
                      {numberText(flood.peak_m3s.measured)}
                      {!flood.measured_above && <small> no flood</small>}
                    </td>
                    <td>
                      {numberText(flood.peak_m3s.calculated)}
                      {!flood.calculated_above && <small> no flood</small>}
                    </td>
                    <td>{percent(flood.peak_m3s.percent)}</td>
                    <td>{shiftText(flood.late_hours)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {floods.windows.length > FEW && (
            <button type="button" className="button small" onClick={() => setAll(!all)}>
              {all ? 'Show fewer floods' : `Show all ${floods.windows.length} floods`}
            </button>
          )}
        </details>
      )}
      {floods.cut_off > 0 && (
        <p className="muted">
          Floods at a gap or an end of the record: {floods.cut_off}. They are left out.
        </p>
      )}
    </>
  )
}
