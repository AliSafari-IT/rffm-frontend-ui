import { useState } from 'react'
import {
  cellText,
  mapOfColumn,
  tableText,
  type MapPreview,
  type StepTable,
} from '../../data/mapSteps'
import { MapView } from './MapView'

const FEW = 25

/** The tables of a step. Numbers per sub-basin can also be seen as a map. */
export function StepTables({ tables, sheds }: { tables: StepTable[]; sheds?: MapPreview }) {
  return tables.map((table) => (
    <OneTable key={table.name} table={table} sheds={table.per_subbasin ? sheds : undefined} />
  ))
}

function OneTable({ table, sheds }: { table: StepTable; sheds: MapPreview | undefined }) {
  const [all, setAll] = useState(false)
  const [column, setColumn] = useState(0)
  const rows = all ? table.rows : table.rows.slice(0, FEW)
  const whole = table.rows.length === table.total
  const file = table.file.split('/').at(-1)!
  return (
    <section className="step-table" aria-label={table.title}>
      <h3>
        {table.title} <small className="muted">{file}</small>
      </h3>
      {sheds && (
        <>
          <label className="colour-by">
            Colour the sub-basins by
            <select
              className="app-auth-input"
              value={column}
              onChange={({ target }) => setColumn(Number(target.value))}
            >
              {table.columns.map(({ key, label }, i) => (
                <option key={key} value={i}>
                  {i === 0 ? 'Their number' : label}
                </option>
              ))}
            </select>
          </label>
          <MapView key={column} map={column === 0 ? sheds : mapOfColumn(sheds, table, column)} />
        </>
      )}
      <div className="table-wrap" tabIndex={0} role="region" aria-label={`Table: ${table.title}`}>
        <table>
          <thead>
            <tr>
              {table.columns.map(({ key, label, unit }) => (
                <th key={key} scope="col">
                  {label}
                  {unit && <small> {unit}</small>}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr key={i}>
                {row.map((value, k) =>
                  k === 0 ? (
                    <th key={k} scope="row">
                      {value}
                    </th>
                  ) : (
                    <td key={k}>{cellText(value)}</td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="row-actions">
        {table.rows.length > FEW && (
          <button type="button" className="button small" onClick={() => setAll(!all)}>
            {all ? 'Show fewer rows' : `Show all ${table.rows.length} rows`}
          </button>
        )}
        {whole ? (
          <button type="button" className="button small" onClick={() => save(file, table)}>
            Download {file}
          </button>
        ) : (
          <span className="muted">
            These are {table.rows.length} of {table.total} rows. The file {table.file} on your
            computer has them all.
          </span>
        )}
      </p>
    </section>
  )
}

function save(name: string, table: StepTable) {
  const url = URL.createObjectURL(new Blob([tableText(table)], { type: 'text/csv' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
