import { useState, type FormEvent } from 'react'
import { cellOf, valueAt, type Choices, type MapPreview } from '../../data/mapSteps'
import { className, folderName, subbasinsOf, toggled, type Places } from '../../data/studies'
import { MapView } from '../prepare/MapView'

/** How to read the numbers of a second map. */
const TRANSLATIONS: Record<string, string> = {
  project: 'As the present map of this project',
  none: 'They are the classes of the model',
}

const OF: Record<string, string> = {
  class: 'Of the cells that can change',
  subbasins: 'Of the chosen subbasins',
  basin: 'Of the whole basin',
}
const RULES: Record<string, string> = {
  nearest: 'Nearest to the new land cover as it is now',
  flattest: 'Flattest first',
  random: 'Random cells',
}
const PERCENT = /^\d{1,3}(\.\d{1,6})?$/
const SEED = /^\d{1,10}$/
/** The largest seed that the map tool takes. */
const LAST_SEED = 2 ** 31 - 1
/** An experiment compares at most this many alternatives. */
const MOST_DRAWS = 10

/** The choices for one alternative. The computer makes its maps. */
export function NewLandCover(props: {
  places: Places
  sheds: MapPreview | undefined
  files: string[]
  taken: string[]
  busy: boolean
  /** One step for each: random draws of the same change are several alternatives. */
  onMake: (sets: Choices[]) => void
}) {
  const { places, sheds, files, taken, busy, onMake } = props
  const [name, setName] = useState('')
  const [method, setMethod] = useState<'convert' | 'share' | 'map'>('convert')
  const [from, setFrom] = useState<number[]>([])
  const [to, setTo] = useState('')
  const [percent, setPercent] = useState('')
  const [of, setOf] = useState('class')
  const [rule, setRule] = useState('nearest')
  const [seed, setSeed] = useState('1')
  const [draws, setDraws] = useState('5')
  const [map, setMap] = useState('')
  const [translate, setTranslate] = useState('project')
  const [everywhere, setEverywhere] = useState(false)
  const [subbasins, setSubbasins] = useState('')
  const [upstream, setUpstream] = useState(false)

  const folder = folderName(name)
  const chosen = subbasinsOf(subbasins)
  const random = method === 'share' && rule === 'random'
  const count = random ? Number(draws) : 1
  const goodCount = Number.isInteger(count) && count >= 1 && count <= MOST_DRAWS
  const names =
    count > 1 && goodCount
      ? Array.from({ length: count }, (_, i) => `${folder.slice(0, 37)}_${i + 1}`)
      : [folder]
  const problem = !folder
    ? 'Give the alternative a name.'
    : names.some((each) => taken.includes(each))
      ? 'There is an alternative with this name already.'
      : method !== 'map' && from.length === 0
        ? 'Choose which land cover changes.'
        : method === 'share' &&
            !(PERCENT.test(percent.trim()) && Number(percent) > 0 && Number(percent) <= 100)
          ? 'Give a percentage above 0 and up to 100.'
          : !goodCount
            ? `Make 1 to ${MOST_DRAWS} draws.`
            : random && !(SEED.test(seed.trim()) && Number(seed) + count - 1 <= LAST_SEED)
              ? `Give a whole number as the seed. The last draw can have ${LAST_SEED} at most.`
              : !everywhere && !chosen?.length
                ? 'Choose the subbasins, by number or on the map.'
                : ''
  const make = (event: FormEvent) => {
    event.preventDefault()
    if (problem) return
    const change: Choices =
      method === 'map'
        ? { 'landcover.map': map, 'landcover.translate': translate }
        : { 'landcover.from': from.join(), 'landcover.to': Number(to) }
    const part: Choices =
      method === 'share'
        ? {
            'landcover.percent': Number(percent),
            'landcover.percent_of': of,
            'landcover.rule': rule,
          }
        : {}
    onMake(
      names.map((each, i) => ({
        'landcover.name': each,
        'landcover.method': method,
        ...change,
        ...part,
        ...(random && { 'landcover.seed': Number(seed) + i }),
        'landcover.subbasins': everywhere ? 'all' : subbasins,
        'landcover.upstream': !everywhere && upstream,
      })),
    )
  }
  return (
    <form className="start-form" onSubmit={make}>
      <label>
        Name of the alternative
        <input
          className="app-auth-input"
          value={name}
          onChange={(event) => setName(event.target.value)}
          maxLength={60}
          placeholder="Town in the upper valley"
          required
        />
        {folder && (
          <small className="muted">
            {names.length > 1 ? 'Their' : 'Its'} maps go into{' '}
            <code>land-cover-alternatives/{names[0]}</code>
            {names.length > 1 && (
              <>
                {' '}
                to <code>{names.at(-1)}</code>
              </>
            )}{' '}
            on your computer.
          </small>
        )}
      </label>
      <fieldset className="options">
        <legend>What changes?</legend>
        <label className="option">
          <input
            type="radio"
            name="method"
            checked={method === 'convert'}
            onChange={() => setMethod('convert')}
          />
          <span>
            <strong>One land cover becomes another</strong>
            <small>In every cell of the chosen subbasins that has it now.</small>
          </span>
        </label>
        {places.methods?.includes('share') && (
          <label className="option">
            <input
              type="radio"
              name="method"
              checked={method === 'share'}
              onChange={() => setMethod('share')}
            />
            <span>
              <strong>A part of it becomes another</strong>
              <small>A percentage of the cells, and a rule for which ones.</small>
            </span>
          </label>
        )}
        <label className="option">
          <input
            type="radio"
            name="method"
            checked={method === 'map'}
            onChange={() => setMethod('map')}
          />
          <span>
            <strong>Take it from a second map</strong>
            <small>Such as a map of another year, or a plan, in the folder of the project.</small>
          </span>
        </label>
      </fieldset>
      {method !== 'map' ? (
        <>
          <fieldset className="class-choice">
            <legend>Land cover that changes</legend>
            {places.classes.map((each) => (
              <label key={each.number} className="switch">
                <input
                  type="checkbox"
                  checked={from.includes(each.number)}
                  onChange={({ target }) =>
                    setFrom(
                      target.checked
                        ? [...from, each.number]
                        : from.filter((number) => number !== each.number),
                    )
                  }
                />
                {className(each)} <small className="muted">{each.area_km2.toFixed(1)} km²</small>
              </label>
            ))}
          </fieldset>
          <label>
            What it becomes
            <select value={to} onChange={(event) => setTo(event.target.value)} required>
              <option value="">Choose</option>
              {places.all_classes.map((each) => (
                <option key={each.number} value={each.number}>
                  {className(each)}
                </option>
              ))}
            </select>
          </label>
          {method === 'share' && (
            <>
              <label>
                Percentage that changes
                <input
                  className="app-auth-input"
                  inputMode="decimal"
                  value={percent}
                  onChange={(event) => setPercent(event.target.value)}
                  placeholder="25"
                />
              </label>
              <label>
                Of what
                <select value={of} onChange={(event) => setOf(event.target.value)}>
                  {Object.entries(OF).map(([key, text]) => (
                    <option key={key} value={key}>
                      {text}
                    </option>
                  ))}
                </select>
                <small className="muted">
                  For all chosen subbasins together, not for each of them.
                </small>
              </label>
              <label>
                Which cells
                <select value={rule} onChange={(event) => setRule(event.target.value)}>
                  {Object.entries(RULES).map(([key, text]) => (
                    <option key={key} value={key}>
                      {text}
                    </option>
                  ))}
                </select>
                <small className="muted">
                  A simple way to place the change. It does not predict where it will happen.
                </small>
              </label>
              {random && (
                <>
                  <label>
                    Draws
                    <input
                      className="app-auth-input"
                      type="number"
                      min={1}
                      max={MOST_DRAWS}
                      value={draws}
                      onChange={(event) => setDraws(event.target.value)}
                    />
                    <small className="muted">
                      Each draw is an alternative with other cells. Together they show how much the
                      place matters.
                    </small>
                  </label>
                  <label>
                    Seed of the first draw
                    <input
                      className="app-auth-input"
                      inputMode="numeric"
                      value={seed}
                      onChange={(event) => setSeed(event.target.value)}
                    />
                    <small className="muted">The same number gives the same cells again.</small>
                  </label>
                </>
              )}
            </>
          )}
        </>
      ) : (
        <>
          <label>
            Map of the other land cover
            <select value={map} onChange={(event) => setMap(event.target.value)} required>
              <option value="">Choose</option>
              {files
                .filter((file) => /\.(asc|tif|tiff)$/i.test(file))
                .map((file) => (
                  <option key={file}>{file}</option>
                ))}
            </select>
          </label>
          <label>
            Its numbers
            <select value={translate} onChange={(event) => setTranslate(event.target.value)}>
              {places.translations.map((each) => (
                <option key={each} value={each}>
                  {TRANSLATIONS[each] ?? each}
                </option>
              ))}
            </select>
          </label>
        </>
      )}
      <label className="switch">
        <input
          type="checkbox"
          checked={everywhere}
          onChange={({ target }) => setEverywhere(target.checked)}
        />
        In the whole basin
      </label>
      {!everywhere && (
        <>
          <label>
            Subbasins
            <input
              className="app-auth-input"
              value={subbasins}
              onChange={(event) => setSubbasins(event.target.value)}
              placeholder="1-3, 7"
              aria-invalid={chosen === null}
            />
            <small className="muted">
              Type the numbers{sheds && ', or click on the map to add and remove them'}.
            </small>
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={upstream}
              onChange={({ target }) => setUpstream(target.checked)}
            />
            Also everything upstream of them
          </label>
          {sheds && (
            <MapView
              map={sheds}
              onPick={(place) => {
                const [column, row] = cellOf(sheds, place)
                const number = valueAt(sheds, Math.floor(column), Math.floor(row))
                if (number !== null) setSubbasins((before) => toggled(before, number))
              }}
            />
          )}
        </>
      )}
      <div className="row-actions">
        <button className="button" disabled={busy || problem !== ''}>
          {names.length > 1 ? `Make these ${names.length} land covers` : 'Make this land cover'}
        </button>
        {problem && <span className="muted">{problem}</span>}
      </div>
    </form>
  )
}
