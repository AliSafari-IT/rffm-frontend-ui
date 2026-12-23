import { failedStep, failure } from '../data/failure'
import type { ModelRunDetail } from '../data/api'

/** Why a run failed, at which step, and what to do. The log follows further down the page. */
export function RunFailure({ run }: { run: ModelRunDetail }) {
  if (!run.error) return null
  const { what, todo } = failure(run.error, run.log)
  const step = failedStep(run)
  return (
    <section className="note failure" aria-labelledby="failure">
      <h2 id="failure">What went wrong</h2>
      <p className="error">{what}</p>
      {step && <p>{step}</p>}
      {todo && (
        <>
          <h3>What you can do</h3>
          <p>{todo}</p>
        </>
      )}
      {run.log.length > 0 && (
        <p>
          <a href="#log">Go to the technical log</a>
        </p>
      )}
    </section>
  )
}
