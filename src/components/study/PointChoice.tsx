import { useState } from 'react'
import type { Point } from '../../data/studies'

const NAME = /^[A-Za-z0-9_]{1,32}$/

/** The outlets inside the basin where the runs are compared as well. */
export function PointChoice(props: {
  points: Point[]
  /** Numbers of all subbasins. */
  subbasins: number[]
  onChange: (points: Point[]) => void
}) {
  const { points, subbasins, onChange } = props
  const [name, setName] = useState('')
  const [subbasin, setSubbasin] = useState('')
  const given = name.trim() || (subbasin && `subbasin_${subbasin}`)
  const taken = given === 'basin_outlet' || points.some((point) => point.name === given)
  const add = () => {
    onChange([...points, { name: given, subbasin: Number(subbasin) }])
    setName('')
    setSubbasin('')
  }
  return (
    <>
      <ul className="rows">
        <li>
          <span>
            <strong>Outlet of the basin</strong>
            <small>Always compared.</small>
          </span>
        </li>
        {points.map((point) => (
          <li key={point.name}>
            <span>
              <strong>{point.name}</strong>
              <small>Outlet of subbasin {point.subbasin}</small>
            </span>
            <button
              type="button"
              className="button small"
              aria-label={`Leave out ${point.name}`}
              onClick={() => onChange(points.filter((each) => each !== point))}
            >
              Leave out
            </button>
          </li>
        ))}
      </ul>
      <div className="start-form">
        <div className="fields">
          <label>
            Outlet of subbasin
            <select value={subbasin} onChange={(event) => setSubbasin(event.target.value)}>
              <option value="">Choose</option>
              {subbasins.map((number) => (
                <option key={number}>{number}</option>
              ))}
            </select>
          </label>
          <label>
            Its name (optional)
            <input
              className="app-auth-input"
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={32}
              placeholder={subbasin && `subbasin_${subbasin}`}
            />
          </label>
        </div>
        <div className="row-actions">
          <button
            type="button"
            className="button small"
            disabled={!subbasin || taken || !NAME.test(given)}
            onClick={add}
          >
            Add this place
          </button>
          {taken && <span className="muted">There is a place with this name.</span>}
          {name && !NAME.test(given) && (
            <span className="muted">Use letters, digits and _ only.</span>
          )}
        </div>
      </div>
    </>
  )
}
