/** Measured flow in an experiment: texts for its role, and reading the file of a person. */
import type { components } from './api.generated'

type Schemas = components['schemas']
export type Observation = Schemas['ObservationOut']
export type NewObservation = Schemas['NewObservation']
export type PlaceValidation = Schemas['PlaceValidation']
export type Evaluation = Schemas['Evaluation']
export type Role = Observation['role']

export const ROLES: Record<Role, [title: string, help: string]> = {
  independent: ['Independent', 'No calibration used this flow in any way.'],
  validation: ['Validation', 'The model was not fitted to this flow.'],
  calibration: ['Calibration', 'The model was fitted to this flow. It shows the fit, and no more.'],
}

export const STATUS_TEXTS: Record<PlaceValidation['status'], string> = {
  independent: 'Compared with independent flow',
  validation: 'Compared with flow that the model was not fitted to',
  calibration_only: 'Not validated: only compared with flow that the model was fitted to',
  none: 'Not validated: no measured flow was compared here',
}

/** An analysis from before this existed has no entry. */
export const statusOf = (validation: PlaceValidation[] | undefined, place: string) =>
  validation?.find(({ name }) => name === place)?.status

const DAY = /^\d{4}-\d{2}-\d{2}$/

export interface Tidied {
  text: string
  /** Rows with a flow. */
  rows: number
  /** Rows without one: empty, no number, or below zero, which is a usual code for it. */
  missing: number
}

/** Leaves out the rows without a measurement, and gives a bare day its time. The website service
 * checks all other things, and names the line. */
export function tidied(text: string): Tidied {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/)
  let [rows, missing] = [0, 0]
  const kept = lines
    .filter((line) => line.trim() !== '')
    .flatMap((line, i) => {
      const cells = line.split(',').map((cell) => cell.trim())
      if (i === 0 || cells.length !== 2) return [line]
      const [time = '', value = ''] = cells
      if (/^(|nan|na|null|-\d.*)$/i.test(value)) {
        missing += 1
        return []
      }
      rows += 1
      return [`${DAY.test(time) ? `${time}T00:00` : time},${value}`]
    })
  return { text: kept.join('\n'), rows, missing }
}
