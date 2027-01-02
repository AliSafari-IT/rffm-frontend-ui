import { useState, type FormEvent } from 'react'
import type { Choices } from '../../data/mapSteps'
import { leadTo } from '../../data/leadTo'
import { folderName } from '../../data/studies'
import { MONTHS, type Climate, type WeatherSeries } from '../../data/weather'
import { At, Question, Way, type Problem } from './Guided'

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
  id: string
  label: string
  problem: Problem | undefined
  values: string[]
  monthly: boolean
  onChange: (values: string[]) => void
}) {
  const { id, label, values, monthly, problem, onChange } = props
  const input = (i: number, name: string) => (
    <label key={i}>
      {name}
      <input
        id={monthly ? undefined : id}
        className="app-auth-input"
        inputMode="text"
        value={values[i]}
        onChange={({ target }) => onChange(values.map((v, k) => (k === i ? target.value : v)))}
        placeholder="0"
        aria-invalid={problem?.field === id}
      />
      {!monthly && <At field={id} problem={problem} />}
    </label>
  )
  if (!monthly) return input(0, label)
  return (
    <fieldset id={id} className="class-choice months">
      <legend>{label}</legend>
      {MONTHS.map((month, i) => input(i, month))}
      <At field={id} problem={problem} />
    </fieldset>
  )
}

const EMPTY = Array<string>(12).fill('')

/** What was given before, for the fields: one value, or twelve. */
function given(recipe: Climate['recipe'], key: string): string[] {
  const values = Array.isArray(recipe[key]) ? recipe[key].map(String) : []
  return EMPTY.map((none, i) => {
    const value = values[values.length === 1 ? 0 : i] ?? none
    return Number(value) ? value : ''
  })
}

/** With the sign in words: -10 % and +10 % must not get the same folder. */
const folderOf = (name: string) =>
  folderName(name.replaceAll(/(?<!\d)[-−](?=\d)/g, 'minus ').replaceAll('+', 'plus '))

const signed = (value: string) => (Number(value) > 0 ? `+${Number(value)}` : `${Number(value)}`)

/** The questions for one alternative. The computer makes its tables. */
export function NewWeather(props: {
  series: WeatherSeries
  taken: string[]
  busy: boolean
  /** To begin with the choices of this one. */
  from: Climate | undefined
  onMake: (set: Choices, title: string) => void
}) {
  const { series, taken, busy, onMake } = props
  const { trends, pet } = series
  const possible = (['precipitation', 'temperature'] as const).filter((name) => trends[name])
  const recipe = props.from?.recipe ?? {}
  const long = (key: string) => Array.isArray(recipe[key]) && recipe[key].length > 1
  const [typed, setTyped] = useState<string>()
  const [method, setMethod] = useState<'change' | 'detrend'>(
    recipe.method === 'detrend' ? 'detrend' : 'change',
  )
  const [monthly, setMonthly] = useState(
    long('precipitation') || long('temperature') || long('pet_percent'),
  )
  const [rain, setRain] = useState(() => given(recipe, 'precipitation'))
  const [warmth, setWarmth] = useState(() => given(recipe, 'temperature'))
  const [remove, setRemove] = useState<string>(
    String(recipe.remove ?? (possible.length === 2 ? 'both' : (possible[0] ?? ''))),
  )
  const first = trends.precipitation ?? trends.temperature
  const [reference, setReference] = useState(String(recipe.reference ?? first?.first_year ?? ''))
  const [follows, setFollows] = useState(String(recipe.pet ?? ''))
  const [percent, setPercent] = useState(() => given(recipe, 'pet_percent'))
  const [asked, setAsked] = useState(false)

  const rainfall = changeOf(rain, monthly, -100, series.max_percent)
  const degrees = changeOf(warmth, monthly, -series.max_degrees, series.max_degrees)
  const evaporation = changeOf(percent, monthly && method === 'change', -100, series.max_percent)
  const isZero = (text: string | null) => text !== null && text.split(',').every((v) => !Number(v))
  const warmer = method === 'change' ? !isZero(degrees) : remove !== 'precipitation'
  const choices = pet.choices.filter((each) => warmer || ['percent', 'unchanged'].includes(each))
  // Without another temperature there is nothing to follow.
  const how = choices.includes(follows) ? follows : warmer ? '' : 'unchanged'
  const noRain = method === 'change' ? isZero(rainfall) : remove === 'temperature'

  const suggestion = (): string => {
    const parts =
      method === 'detrend'
        ? [`No trend, as ${reference}`]
        : monthly
          ? ['Change per month']
          : [
              ...(rainfall && !noRain ? [`Rain ${signed(rainfall)} %`] : []),
              ...(degrees && warmer ? [`${signed(degrees)} °C`] : []),
              ...(how === 'percent' && evaporation && !isZero(evaporation)
                ? [`evaporation ${signed(evaporation)} %`]
                : []),
            ]
    const base = parts.join(', ')
    if (!base) return ''
    for (let n = 1; ; n++) {
      const next = n === 1 ? base : `${base} (${n})`
      if (!taken.includes(folderOf(next))) return next
    }
  }
  const name = typed ?? suggestion()
  const folder = folderOf(name)
  const problemOf = (): Problem | undefined => {
    if (method === 'change' && rainfall === null) {
      return {
        field: 'w-rain',
        text: `Give numbers from -100 to ${series.max_percent}, with a point and not a comma.`,
      }
    }
    if (method === 'change' && degrees === null) {
      return {
        field: 'w-warmth',
        text: `Give numbers from -${series.max_degrees} to ${series.max_degrees}, with a point and not a comma.`,
      }
    }
    if (how === '') return { field: 'w-pet', text: 'Choose one of these.' }
    if (how === 'percent' && evaporation === null) {
      return {
        field: 'w-evaporation',
        text: `Give numbers from -100 to ${series.max_percent}, with a point and not a comma.`,
      }
    }
    const sameEvaporation = how === 'unchanged' || (how === 'percent' && isZero(evaporation))
    if (noRain && sameEvaporation && !(warmer && series.snow)) {
      return warmer
        ? {
            field: 'w-pet',
            text: 'This model has no snow, so the temperature would change nothing. Let evapotranspiration follow.',
          }
        : { field: 'w-rain', text: 'Give more or less rain, or another temperature.' }
    }
    if (!folder) return { field: 'w-name', text: 'Give it a name, with a letter or a digit.' }
    if (taken.includes(folder)) {
      return { field: 'w-name', text: 'You have a weather with this name. Take another name.' }
    }
    return undefined
  }
  const problem = problemOf()
  const shown = asked ? problem : undefined
  const make = (event: FormEvent) => {
    event.preventDefault()
    setAsked(true)
    if (problem) {
      leadTo(problem.field)
      return
    }
    onMake(
      {
        'climate.name': folder,
        'climate.method': method,
        ...(method === 'change'
          ? { 'climate.precipitation': rainfall, 'climate.temperature': degrees }
          : { 'climate.remove': remove, 'climate.reference': Number(reference) }),
        'climate.pet': how,
        ...(how === 'percent' && { 'climate.pet_percent': evaporation }),
      },
      name,
    )
  }
  const evapotranspiration = choices.length > 0 && (
    <>
      <Question id="w-pet" title="What does evapotranspiration do?">
        {choices.map((each) => (
          <Way
            key={each}
            group="pet"
            checked={how === each}
            title={PET[each]?.[0] ?? each}
            about={
              each === 'unchanged' && !warmer
                ? 'The temperature does not change either.'
                : PET[each]?.[1]
            }
            onChoose={() => setFollows(each)}
          />
        ))}
        <At field="w-pet" problem={shown} />
      </Question>
      {how === 'percent' && (
        <Amounts
          id="w-evaporation"
          label="Evapotranspiration, %"
          values={percent}
          monthly={monthly && method === 'change'}
          problem={shown}
          onChange={setPercent}
        />
      )}
    </>
  )
  return (
    <form className="start-form guided" onSubmit={make} noValidate>
      <Question id="w-kind" title="What kind of change?">
        <Way
          group="weather-method"
          checked={method === 'change'}
          title="More or less rain, or another temperature"
          about="You give the numbers."
          onChoose={() => setMethod('change')}
        />
        <Way
          group="weather-method"
          checked={method === 'detrend'}
          disabled={possible.length === 0}
          title="The record without its trend"
          about={
            possible.length
              ? 'The straight line through the years goes away. This is not a world without climate change.'
              : `The record needs ${series.min_years} whole years for this.`
          }
          onChoose={() => setMethod('detrend')}
        />
      </Question>
      {method === 'change' ? (
        <>
          <p className="muted">One of the two is enough. Write -10 for 10 % less rain.</p>
          <Amounts
            id="w-rain"
            label="Rainfall, %"
            values={rain}
            monthly={monthly}
            problem={shown}
            onChange={setRain}
          />
          <Amounts
            id="w-warmth"
            label="Temperature, °C"
            values={warmth}
            monthly={monthly}
            problem={shown}
            onChange={setWarmth}
          />
          <label className="switch">
            <input
              type="checkbox"
              checked={monthly}
              onChange={({ target }) => setMonthly(target.checked)}
            />
            Another value for each month
          </label>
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
      {warmer
        ? evapotranspiration
        : choices.length > 1 && (
            <details open={how === 'percent'}>
              <summary>Change evapotranspiration too (optional)</summary>
              {evapotranspiration}
            </details>
          )}
      <label>
        Its name
        <input
          id="w-name"
          className="app-auth-input"
          value={name}
          onChange={(event) => setTyped(event.target.value)}
          maxLength={60}
          placeholder="Comes by itself, and you can change it"
          aria-invalid={shown?.field === 'w-name'}
        />
        <At field="w-name" problem={shown} />
      </label>
      <div className="row-actions">
        <button className="button primary" disabled={busy}>
          Make this weather
        </button>
        <span className="muted">
          Your computer makes its tables. Your own tables stay as they are.
        </span>
      </div>
    </form>
  )
}
