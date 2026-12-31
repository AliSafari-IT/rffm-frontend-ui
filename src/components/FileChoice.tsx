import { useState, type ReactNode } from 'react'

export interface Choice {
  path: string
  label: string
  problem?: string | null
}

const OTHER = ' other'

/** A file from what is known, or a typed path. A path that is not in the list stays typed. */
export function FileChoice(props: {
  label: string
  choices: Choice[]
  path: string
  onChange: (path: string) => void
  placeholder: string
  children?: ReactNode
}) {
  const { label, choices, path, onChange, placeholder, children } = props
  const known = choices.some((choice) => choice.path === path)
  const [typing, setTyping] = useState(false)
  const other = !known && (typing || path !== '' || choices.length === 0)
  return (
    <div className="file-choice">
      <label>
        {label}
        {choices.length > 0 && (
          <select
            aria-label={label}
            value={other ? OTHER : path}
            onChange={({ target }) => {
              setTyping(target.value === OTHER)
              onChange(target.value === OTHER ? '' : target.value)
            }}
          >
            <option value="">Choose…</option>
            {choices.map((choice) => (
              <option key={choice.path} value={choice.path} disabled={Boolean(choice.problem)}>
                {choice.label}
                {choice.problem && ` (cannot be used: ${choice.problem})`}
              </option>
            ))}
            <option value={OTHER}>Another file on my computer…</option>
          </select>
        )}
        {other && (
          <input
            className="app-auth-input"
            aria-label={`${label}, path in the runner's folder`}
            value={path}
            onChange={(event) => onChange(event.target.value)}
            maxLength={500}
            placeholder={placeholder}
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
          />
        )}
      </label>
      {other && <small className="muted">The path of the file in the runner's folder.</small>}
      {children}
    </div>
  )
}
