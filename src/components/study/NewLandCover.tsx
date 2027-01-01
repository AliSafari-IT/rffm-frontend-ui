import { useState, type FormEvent } from 'react'
import { cellOf, valueAt, type Choices, type MapPreview } from '../../data/mapSteps'
import { className, folderName, subbasinsOf, toggled, type Places } from '../../data/studies'
import { MapView } from '../prepare/MapView'

/** How to read the numbers of a second map. */
const TRANSLATIONS: Record<string, string> = {
  project: 'As the present map of this project',
  none: 'They are the classes of the model',
}

/** The choices for one alternative. The computer makes its maps. */
export function NewLandCover(props: {
  places: Places
  sheds: MapPreview | undefined
  files: string[]
  taken: string[]
  busy: boolean
  onMake: (set: Choices) => void
}) {
  const { places, sheds, files, taken, busy, onMake } = props
  const [name, setName] = useState('')
  const [method, setMethod] = useState<'convert' | 'map'>('convert')
  const [from, setFrom] = useState<number[]>([])
  const [to, setTo] = useState('')
  const [map, setMap] = useState('')
  const [translate, setTranslate] = useState('project')
  const [everywhere, setEverywhere] = useState(false)
  const [subbasins, setSubbasins] = useState('')
  const [upstream, setUpstream] = useState(false)

  const folder = folderName(name)
  const chosen = subbasinsOf(subbasins)
  const problem = !folder
    ? 'Give the alternative a name.'
    : taken.includes(folder)
      ? 'There is an alternative with this name already.'
      : method === 'convert' && from.length === 0
        ? 'Choose which land cover changes.'
        : !everywhere && !chosen?.length
          ? 'Choose the subbasins, by number or on the map.'
          : ''
  const make = (event: FormEvent) => {
    event.preventDefault()
    if (problem) return
    const change: Choices =
      method === 'convert'
        ? { 'landcover.from': from.join(), 'landcover.to': Number(to) }
        : { 'landcover.map': map, 'landcover.translate': translate }
    onMake({
      'landcover.name': folder,
      'landcover.method': method,
      ...change,
      'landcover.subbasins': everywhere ? 'all' : subbasins,
      'landcover.upstream': !everywhere && upstream,
    })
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
            Its maps go into <code>land-cover-alternatives/{folder}</code> on your computer.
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
      {method === 'convert' ? (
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
          Make this land cover
        </button>
        {problem && <span className="muted">{problem}</span>}
      </div>
    </form>
  )
}
