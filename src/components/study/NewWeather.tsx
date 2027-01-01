import { useState, type FormEvent } from 'react'
import type { Choices } from '../../data/mapSteps'
import { folderName } from '../../data/studies'
import { MONTHS, type WeatherSeries } from '../../data/weather'

const NUMBER = /^[+-]?\d{1,4}(\.\d{1,6})?$/
const PET: Record<string, [title: string, about: string]> = {
  recompute: [
    'Calculate it again',
    'By the formula of this project, from the changed temperatures.',
  ],
  ratio: [
    'Let the measured series follow the temperature',
    'Each month gets the ratio of Oudin’s formula after and before the change.',
  ],
  percent: ['Give a percentage', 'When you know better how it changes.'],
  unchanged: ['Leave it as it is', 'The effect of the temperature is then not complete.'],
}

/** One number for the year, or twelve. null: not such numbers. */
function changeOf(values: string[], monthly: boolean, low: number, high: number): string | null {
  const used = (monthly ? values : values.slice(0, 1)).map((each) => each.trim() || '0')
  const fine = used.every(
    (each) => NUMBER.test(each) && Number(each) >= low && Number(each) <= high,
  )
  return fine ? used.join(',') : null
}

/** Numbers for the whole year, or for each month. */
function Amounts(props: {
  label: string
  values: string[]
  monthly: boolean
  onChange: (values: string[]) => void
}) {
  const { label, values, monthly, onChange } = props
  const input = (i: number, name: string) => (
    <label key={i}>
      {name}
      <input
        className="app-auth-input"
        inputMode="text"
        value={values[i]}
        onChange={({ target }) => onChange(values.map((v, k) => (k === i ? target.value : v)))}
        placeholder="0"
      />
    </label>
  )
  if (!monthly) return input(0, label)
  return (
    <fieldset className="class-choice months">
      <legend>{label}</legend>
      {MONTHS.map((month, i) => input(i, month))}
    </fieldset>
  )
}

const EMPTY = Array<string>(12).fill('')

/** The choices for one alternative. The computer makes its tables. */
export function NewWeather(props: {
  series: WeatherSeries
  taken: string[]
  busy: boolean
  onMake: (set: Choices) => void
}) {
  const { series, taken, busy, onMake } = props
  const { trends, pet } = series
  const possible = (['precipitation', 'temperature'] as const).filter((name) => trends[name])
  const [name, setName] = useState('')
  const [method, setMethod] = useState<'change' | 'detrend'>('change')
  const [monthly, setMonthly] = useState(false)
  const [rain, setRain] = useState(EMPTY)
  const [warmth, setWarmth] = useState(EMPTY)
  const [remove, setRemove] = useState<string>(possible.length === 2 ? 'both' : (possible[0] ?? ''))
  const first = trends.precipitation ?? trends.temperature
  const [reference, setReference] = useState(String(first?.first_year ?? ''))
  const [follows, setFollows] = useState('')
  const [percent, setPercent] = useState(EMPTY)

  const folder = folderName(name)
  const rainfall = changeOf(rain, monthly, -100, series.max_percent)
  const degrees = changeOf(warmth, monthly, -series.max_degrees, series.max_degrees)
  const evaporation = changeOf(percent, monthly && method === 'change', -100, series.max_percent)
  const isZero = (text: string | null) => text !== null && text.split(',').every((v) => !Number(v))
  const warmer = method === 'change' ? !isZero(degrees) : remove !== 'precipitation'
  const choices = pet.choices.filter((each) => warmer || ['percent', 'unchanged'].includes(each))
  // Without another temperature there is nothing to follow.
  const how = choices.includes(follows) ? follows : warmer ? '' : 'unchanged'
  const noRain = method === 'change' ? isZero(rainfall) : remove === 'temperature'
  const problemOf = (): string => {
    if (!folder) return 'Give the alternative a name.'
    if (taken.includes(folder)) return 'There is an alternative with this name already.'
    if (method === 'change' && rainfall === null) {
      return `Give the rainfall as numbers from -100 to ${series.max_percent}.`
    }
    if (method === 'change' && degrees === null) {
      return `Give the temperature as numbers from -${series.max_degrees} to ${series.max_degrees}.`
    }
    if (how === '') return 'Choose what evapotranspiration does.'
    if (how === 'percent' && evaporation === null) {
      return `Give evapotranspiration as numbers from -100 to ${series.max_percent}.`
    }
    const sameEvaporation = how === 'unchanged' || (how === 'percent' && isZero(evaporation))
    if (!noRain || !sameEvaporation || (warmer && series.snow)) return ''
    return warmer
      ? 'This model has no snow, so the temperature would change nothing. Let evapotranspiration follow.'
      : 'Give a change that is not zero.'
  }
  const problem = problemOf()
  const make = (event: FormEvent) => {
    event.preventDefault()
    if (problem) return
    onMake({
      'climate.name': folder,
      'climate.method': method,
      ...(method === 'change'
        ? { 'climate.precipitation': rainfall, 'climate.temperature': degrees }
        : { 'climate.remove': remove, 'climate.reference': Number(reference) }),
      'climate.pet': how,
      ...(how === 'percent' && { 'climate.pet_percent': evaporation }),
    })
  }
  return (
    <form className="start-form" onSubmit={make}>
      <label>
        Name of the other weather
        <input
          className="app-auth-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
          placeholder="Warmer and wetter"
          required
        />
        {folder && (
          <small className="muted">
            Its tables go into <code>climate-alternatives/{folder}</code> on your computer.
          </small>
        )}
      </label>
      <fieldset className="options">
        <legend>What kind of change?</legend>
        <label className="option">
          <input
            type="radio"
            name="weather-method"
            checked={method === 'change'}
            onChange={() => setMethod('change')}
          />
          <span>
            <strong>A change that I give</strong>
            <small>
              Rainfall in percent and temperature in °C, for the year or for each month.
            </small>
          </span>
        </label>
        <label className="option">
          <input
            type="radio"
            name="weather-method"
            checked={method === 'detrend'}
            disabled={possible.length === 0}
            onChange={() => setMethod('detrend')}
          />
          <span>
            <strong>The record without its trend</strong>
            <small>
              {possible.length
                ? 'The straight line through the years goes away. This is not a world without climate change.'
                : `The record needs ${series.min_years} whole years for this.`}
            </small>
          </span>
        </label>
      </fieldset>
      {method === 'change' ? (
        <>
          <label className="switch">
            <input
              type="checkbox"
              checked={monthly}
              onChange={({ target }) => setMonthly(target.checked)}
            />
            Another value for each month
          </label>
          <Amounts label="Rainfall, %" values={rain} monthly={monthly} onChange={setRain} />
          <Amounts label="Temperature, °C" values={warmth} monthly={monthly} onChange={setWarmth} />
        </>
      ) : (
        <>
          <label>
            Trend to remove
            <select value={remove} onChange={({ target }) => setRemove(target.value)}>
              {possible.length === 2 && <option value="both">Of rainfall and temperature</option>}
              {trends.precipitation && <option value="precipitation">Of rainfall only</option>}
              {trends.temperature && <option value="temperature">Of temperature only</option>}
            </select>
          </label>
          <label>
            Year of reference
            <select value={reference} onChange={({ target }) => setReference(target.value)}>
              {series.years
                .filter(({ year }) => first && year >= first.first_year && year <= first.last_year)
                .map(({ year }) => (
                  <option key={year}>{year}</option>
                ))}
            </select>
            <small className="muted">
              All years move to the level that the line has in this one.
            </small>
          </label>
        </>
      )}
      {(warmer || choices.length > 1) && (
        <fieldset className="options">
          <legend>What does potential evapotranspiration do?</legend>
          {choices.map((each) => (
            <label key={each} className="option">
              <input
                type="radio"
                name="pet"
                checked={how === each}
                onChange={() => setFollows(each)}
              />
              <span>
                <strong>{PET[each]?.[0] ?? each}</strong>
                <small>
                  {each === 'unchanged' && !warmer
                    ? 'The temperature does not change either.'
                    : PET[each]?.[1]}
                </small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {how === 'percent' && (
        <Amounts
          label="Evapotranspiration, %"
          values={percent}
          monthly={monthly && method === 'change'}
          onChange={setPercent}
        />
      )}
      <div className="row-actions">
        <button className="button" disabled={busy || problem !== ''}>
          Make this weather
        </button>
        {problem && <span className="muted">{problem}</span>}
      </div>
    </form>
  )
}
