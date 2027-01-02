import { useState, type FormEvent } from 'react'
import { leadTo } from '../../data/leadTo'
import { cellOf, valueAt, type Choices, type MapPreview, type StepTable } from '../../data/mapSteps'
import {
  areaIn,
  className,
  folderName,
  listText,
  numberText,
  subbasinsOf,
  toggled,
  withUpstream,
  type LandCover,
  type Places,
} from '../../data/studies'
import { MapView } from '../prepare/MapView'
import { At, Question, Way, type Problem } from './Guided'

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

/** Land cover that people seldom mean to change when they tick everything. */
const SELDOM = /water|wetland|urban|built/i

type Method = 'convert' | 'share' | 'map'

/** The choices of an alternative that was made before, as text for the fields. */
function choicesOf(cover: LandCover | undefined) {
  const recipe = cover?.recipe ?? {}
  const text = (key: string, other: string) => (key in recipe ? String(recipe[key]) : other)
  const numbers = (key: string) => (Array.isArray(recipe[key]) ? recipe[key] : [])
  return {
    method: text('method', 'convert') as Method,
    from: numbers('from'),
    to: text('to', ''),
    percent: text('percent', ''),
    of: text('percent_of', 'class'),
    rule: text('rule', 'nearest'),
    seed: text('seed', '1'),
    map: text('map', ''),
    translate: text('translate', 'project'),
    everywhere: !Array.isArray(recipe.subbasins),
    subbasins: listText(numbers('subbasins')),
    upstream: recipe.upstream === true,
  }
}

/** The questions for one alternative. The computer makes its maps. */
export function NewLandCover(props: {
  places: Places
  /** Land cover per subbasin. */
  table: StepTable | undefined
  sheds: MapPreview | undefined
  files: string[]
  taken: string[]
  busy: boolean
  /** To begin with the choices of this one. */
  from: LandCover | undefined
  /** One step for each: random draws of the same change are several alternatives. */
  onMake: (sets: Choices[], titles: Record<string, string>) => void
}) {
  const { places, table, sheds, files, taken, busy, onMake } = props
  const [first] = useState(() => choicesOf(props.from))
  const [typed, setTyped] = useState<string>()
  const [method, setMethod] = useState(first.method)
  const [ticked, setTicked] = useState(first.from)
  const [to, setTo] = useState(first.to)
  const [percent, setPercent] = useState(first.percent)
  const [of, setOf] = useState(first.of)
  const [rule, setRule] = useState(first.rule)
  const [seed, setSeed] = useState(first.seed)
  const [draws, setDraws] = useState('5')
  const [map, setMap] = useState(first.map)
  const [translate, setTranslate] = useState(first.translate)
  const [everywhere, setEverywhere] = useState(first.everywhere)
  const [subbasins, setSubbasins] = useState(first.subbasins)
  const [upstream, setUpstream] = useState(first.upstream)
  const [asked, setAsked] = useState(false)

  const all = (table?.rows ?? []).flatMap(([n]) => (typeof n === 'number' ? [n] : []))
  const given = subbasinsOf(subbasins)
  const chosen = upstream ? withUpstream(table, given ?? []) : (given ?? [])
  const unknown = all.length ? (given ?? []).find((each) => !all.includes(each)) : undefined
  const placed = everywhere || chosen.length > 0
  const areaOf = ({ number, area_km2 }: Places['classes'][number]) =>
    everywhere || !chosen.length ? area_km2 : (areaIn(table, number, chosen) ?? area_km2)
  // The computer refuses a land cover that is not there.
  const present = places.classes.filter((each) => areaOf(each) > 0)
  const from = present.filter((each) => ticked.includes(each.number))
  const target = places.all_classes.find((each) => each.number === Number(to) && to !== '')
  const moving = from.filter((each) => each.number !== target?.number)
  const lost = moving.filter((each) => SELDOM.test(className(each)))

  const random = method === 'share' && rule === 'random'
  const count = random ? Number(draws) : 1
  const goodCount = Number.isInteger(count) && count >= 1 && count <= MOST_DRAWS
  const foldersOf = (name: string) => {
    const folder = folderName(name)
    return count > 1 && goodCount
      ? Array.from({ length: count }, (_, i) => `${folder.slice(0, 37)}_${i + 1}`)
      : [folder]
  }
  const isTaken = (name: string) => foldersOf(name).some((each) => taken.includes(each))
  const where = everywhere
    ? ''
    : ` in subbasin${chosen.length === 1 && !upstream ? '' : 's'} ${subbasins}${upstream ? ' and above' : ''}`
  const what =
    method === 'map'
      ? (map
          .split('/')
          .at(-1)
          ?.replace(/\.[^.]*$/, '') ?? '')
      : target && moving.length
        ? `${method === 'share' ? `${percent || '…'} % of ` : ''}${
            moving.length === 1 ? className(moving[0]!) : `${moving.length} land covers`
          } to ${className(target)}`
        : ''
  const suggestion = (): string => {
    if (!what) return ''
    const whole = `${what}${where}`
    const base = (whole.length > 60 ? what : whole).slice(0, 60).trim()
    if (!isTaken(base)) return base
    for (let n = 2; ; n++) {
      const next = `${base.slice(0, 32).trim()} ${n}`
      if (!isTaken(next)) return next
    }
  }
  const name = typed ?? suggestion()
  const names = foldersOf(name)

  const problemOf = (): Problem | undefined => {
    if (!everywhere && given === null) {
      return { field: 'lc-subbasins', text: 'Write numbers such as 1-3, 7.' }
    }
    if (!everywhere && !chosen.length) {
      return { field: 'lc-subbasins', text: 'Choose the subbasins: click on the map, or type.' }
    }
    if (!everywhere && unknown !== undefined) {
      return { field: 'lc-subbasins', text: `There is no subbasin ${unknown}.` }
    }
    if (method === 'map') {
      if (!map) return { field: 'lc-map', text: 'Choose the map.' }
    } else {
      if (!from.length) return { field: 'lc-from', text: 'Tick at least one land cover.' }
      if (!target) return { field: 'lc-to', text: 'Choose what it becomes.' }
      if (!moving.length) {
        return { field: 'lc-to', text: 'This is what it is already. Choose another one.' }
      }
    }
    const share = percent.trim()
    if (method === 'share') {
      if (!PERCENT.test(share) || Number(share) <= 0 || Number(share) > 100) {
        return { field: 'lc-percent', text: 'Give a percentage above 0 and up to 100.' }
      }
      if (!goodCount) return { field: 'lc-draws', text: `Make 1 to ${MOST_DRAWS} draws.` }
      if (random && !(SEED.test(seed.trim()) && Number(seed) + count - 1 <= LAST_SEED)) {
        return {
          field: 'lc-seed',
          text: `Give a whole number. The last draw can have ${LAST_SEED} at most.`,
        }
      }
    }
    if (!names[0]) return { field: 'lc-name', text: 'Give it a name, with a letter or a digit.' }
    if (isTaken(name)) {
      return { field: 'lc-name', text: 'You have a land cover with this name. Take another name.' }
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
    const change: Choices =
      method === 'map'
        ? { 'landcover.map': map, 'landcover.translate': translate }
        : {
            'landcover.from': from.map((each) => each.number).join(),
            'landcover.to': Number(to),
          }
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
      Object.fromEntries(
        names.map((each, i) => [each, names.length > 1 ? `${name.slice(0, 55)} ${i + 1}` : name]),
      ),
    )
  }
  const list = (classes: { number: number; name: string | null }[]) =>
    classes.map(className).join(', ')
  return (
    <form className="start-form guided" onSubmit={make} noValidate>
      <Question id="lc-where" title="Where?">
        <Way
          group="where"
          checked={everywhere}
          title="In the whole basin"
          onChoose={() => setEverywhere(true)}
        />
        <Way
          group="where"
          checked={!everywhere}
          title="In some subbasins"
          about="Choose them on the map."
          onChoose={() => setEverywhere(false)}
        />
      </Question>
      {!everywhere && (
        <>
          {sheds && (
            <MapView
              map={sheds}
              chosen={chosen.length ? chosen : undefined}
              nameOf={(value) => `Subbasin ${value}`}
              onPick={(place) => {
                const [column, row] = cellOf(sheds, place)
                const number = valueAt(sheds, Math.floor(column), Math.floor(row))
                if (number !== null) setSubbasins((before) => toggled(before, number))
              }}
            />
          )}
          <label>
            Subbasins
            <input
              id="lc-subbasins"
              className="app-auth-input"
              value={subbasins}
              onChange={(event) => setSubbasins(event.target.value)}
              placeholder="1-3, 7"
              aria-invalid={shown?.field === 'lc-subbasins'}
            />
            <small className="muted">
              {sheds && 'Click on the map to add and remove them, or type their numbers. '}
              {chosen.length > 0 &&
                `Chosen: ${chosen.length}${all.length ? ` of ${all.length}` : ''}.`}
            </small>
            <At field="lc-subbasins" problem={shown} />
          </label>
          <label className="switch">
            <input
              type="checkbox"
              checked={upstream}
              onChange={({ target }) => setUpstream(target.checked)}
            />
            Also everything upstream of them
          </label>
        </>
      )}
      <Question id="lc-what" title="What changes there?">
        <Way
          group="method"
          checked={method === 'convert'}
          title="One land cover becomes another"
          about="Every cell that has it now."
          onChoose={() => setMethod('convert')}
        />
        {places.methods?.includes('share') && (
          <Way
            group="method"
            checked={method === 'share'}
            title="A part of it becomes another"
            about="A percentage of the cells, and a rule for which ones."
            onChoose={() => setMethod('share')}
          />
        )}
        <Way
          group="method"
          checked={method === 'map'}
          title="Take it from a second map"
          about="Such as a map of another year, or a plan, in the folder of the project."
          onChoose={() => setMethod('map')}
        />
      </Question>
      {method !== 'map' ? (
        <>
          <fieldset id="lc-from" className="class-choice">
            <legend>This land cover…</legend>
            {present.map((each) => (
              <label key={each.number} className="switch">
                <input
                  type="checkbox"
                  checked={ticked.includes(each.number)}
                  onChange={({ target }) =>
                    setTicked(
                      target.checked
                        ? [...ticked, each.number]
                        : ticked.filter((number) => number !== each.number),
                    )
                  }
                />
                {className(each)} <small className="muted">{numberText(areaOf(each))} km²</small>
              </label>
            ))}
            {present.length < places.classes.length && (
              <small className="muted absent">
                Not in these subbasins:{' '}
                {list(places.classes.filter((each) => !present.includes(each)))}.
              </small>
            )}
            <At field="lc-from" problem={shown} />
          </fieldset>
          <label>
            …becomes
            <select
              id="lc-to"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              aria-invalid={shown?.field === 'lc-to'}
            >
              <option value="">Choose</option>
              {places.all_classes.map((each) => (
                <option key={each.number} value={each.number}>
                  {className(each)}
                </option>
              ))}
            </select>
            <At field="lc-to" problem={shown} />
          </label>
          {target && lost.length > 0 && (
            <p className="note">
              <strong>
                {list(lost)} {lost.length === 1 ? 'becomes' : 'become'} {className(target)} too.
              </strong>{' '}
              Untick {lost.length === 1 ? 'it' : 'them'} if you do not mean that.
            </p>
          )}
          {method === 'share' && (
            <>
              <label>
                Percentage that changes
                <input
                  id="lc-percent"
                  className="app-auth-input"
                  inputMode="decimal"
                  value={percent}
                  onChange={(event) => setPercent(event.target.value)}
                  placeholder="25"
                />
                <At field="lc-percent" problem={shown} />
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
                      id="lc-draws"
                      className="app-auth-input"
                      type="number"
                      min={1}
                      max={MOST_DRAWS}
                      value={draws}
                      onChange={(event) => setDraws(event.target.value)}
                    />
                    <At field="lc-draws" problem={shown} />
                    <small className="muted">
                      Each draw is an alternative with other cells. Together they show how much the
                      place matters.
                    </small>
                  </label>
                  <label>
                    Seed of the first draw
                    <input
                      id="lc-seed"
                      className="app-auth-input"
                      inputMode="numeric"
                      value={seed}
                      onChange={(event) => setSeed(event.target.value)}
                    />
                    <At field="lc-seed" problem={shown} />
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
            <select id="lc-map" value={map} onChange={(event) => setMap(event.target.value)}>
              <option value="">Choose</option>
              {files
                .filter((file) => /\.(asc|tif|tiff)$/i.test(file))
                .map((file) => (
                  <option key={file}>{file}</option>
                ))}
            </select>
            <At field="lc-map" problem={shown} />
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
      <label>
        Its name
        <input
          id="lc-name"
          className="app-auth-input"
          value={name}
          onChange={(event) => setTyped(event.target.value)}
          maxLength={60}
          placeholder="Comes by itself, and you can change it"
          aria-invalid={shown?.field === 'lc-name'}
        />
        <At field="lc-name" problem={shown} />
      </label>
      {!problem && method !== 'map' && target && placed && (
        <p className="in-words">
          {method === 'share' ? `${percent} % of ` : ''}
          {list(moving)} {method === 'share' || moving.length === 1 ? 'becomes' : 'become'}{' '}
          <strong>{className(target)}</strong>{' '}
          {everywhere
            ? 'in the whole basin.'
            : `in ${chosen.length} subbasin${chosen.length === 1 ? '' : 's'}.`}
        </p>
      )}
      <div className="row-actions">
        <button className="button primary" disabled={busy}>
          {names.length > 1 ? `Make these ${names.length} land covers` : 'Make this land cover'}
        </button>
        <span className="muted">Your computer makes its maps. Your own maps stay as they are.</span>
      </div>
    </form>
  )
}
