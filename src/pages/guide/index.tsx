import { lazy, Suspense } from 'react'

const Guide = lazy(() => import('./Guide'))

/** The guide is long, so its texts are only loaded by those who open it. */
export function GuideRoute() {
  return (
    <Suspense fallback={<p className="page">Loading…</p>}>
      <Guide />
    </Suspense>
  )
}
