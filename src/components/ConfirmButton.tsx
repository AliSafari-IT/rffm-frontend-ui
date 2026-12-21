import { useState } from 'react'

/** A button that asks once more, in the same place, before it does something. */
export function ConfirmButton(props: {
  label: string
  /** What a screen reader says, when the label alone does not tell what the button is for. */
  name?: string
  question: string
  yes: string
  no: string
  busy: boolean
  onConfirm: () => void
}) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button
        type="button"
        className="button small"
        aria-label={props.name}
        onClick={() => setAsking(true)}
      >
        {props.label}
      </button>
    )
  }
  return (
    <span className="row-actions" role="group" aria-label={props.name ?? props.label}>
      <span>{props.question}</span>
      <button
        type="button"
        className="button small danger"
        disabled={props.busy}
        onClick={props.onConfirm}
      >
        {props.yes}
      </button>
      <button type="button" className="button small" onClick={() => setAsking(false)}>
        {props.no}
      </button>
    </span>
  )
}
