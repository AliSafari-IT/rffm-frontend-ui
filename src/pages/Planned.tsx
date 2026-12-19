import type { ReactNode } from 'react'
import { Link } from 'react-router'

/** A part of the platform that is planned but not built yet. */
export function Planned({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="page narrow">
      <p className="eyebrow">Planned</p>
      <h1>{title}</h1>
      <p className="lead">{children}</p>
      <p>
        This view comes once the platform can run models on request. Until then, the{' '}
        <Link to="/explorer">results explorer</Link> shows what a finished run looks like.
      </p>
    </section>
  )
}
