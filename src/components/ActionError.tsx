import type { FieldError } from '../data/api'
import { placeText } from '../data/scenarios'

/** Why something did not work, with every mistake that the API listed. */
export function ActionError({ error, problems = [] }: { error: string; problems?: FieldError[] }) {
  if (!error) return null
  return (
    <div role="alert" className="error">
      <p>{error}</p>
      {problems.length > 1 && <ProblemList problems={problems} />}
    </div>
  )
}

export function ProblemList({ problems }: { problems: FieldError[] }) {
  return (
    <ul>
      {problems.map(({ loc, msg }) => (
        <li key={`${loc.join('/')} ${msg}`}>{[placeText(loc), msg].filter(Boolean).join(': ')}</li>
      ))}
    </ul>
  )
}
