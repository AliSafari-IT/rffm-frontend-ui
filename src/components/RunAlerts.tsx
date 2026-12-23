import type { ModelRunDetail } from '../data/api'

/** What the modeler should know about the parameters, while the run goes on and after it. */
export function RunAlerts({ run }: { run: ModelRunDetail }) {
  const warnings = run.progress?.warnings ?? []
  if (warnings.length === 0) return null
  return (
    <section className="note run-alerts" aria-labelledby="alerts">
      <h2 id="alerts">Look at your parameters</h2>
      <ul>
        {warnings.map((text) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </section>
  )
}
