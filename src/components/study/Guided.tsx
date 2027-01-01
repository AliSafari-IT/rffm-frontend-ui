import type { ReactNode } from 'react'

/** What is still missing or wrong in a form, and the field where to solve it. */
export interface Problem {
  field: string
  text: string
}

/** The problem, directly at its field. */
export const At = ({ field, problem }: { field: string; problem: Problem | undefined }) =>
  problem?.field === field && (
    <small className="error" role="alert">
      {problem.text}
    </small>
  )

/** One question of a form. */
export function Question(props: { id: string; title: string; children: ReactNode }) {
  return (
    <fieldset id={props.id} className="options question">
      <legend>{props.title}</legend>
      {props.children}
    </fieldset>
  )
}

/** One of several ways. */
export function Way(props: {
  group: string
  checked: boolean
  disabled?: boolean
  title: string
  about?: string
  onChoose: () => void
}) {
  return (
    <label className="option">
      <input
        type="radio"
        name={props.group}
        checked={props.checked}
        disabled={props.disabled}
        onChange={props.onChoose}
      />
      <span>
        <strong>{props.title}</strong>
        {props.about && <small>{props.about}</small>}
      </span>
    </label>
  )
}
