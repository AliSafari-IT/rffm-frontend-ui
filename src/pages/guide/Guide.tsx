import { useEffect, type ComponentType } from 'react'
import { NavLink, useParams } from 'react-router'
import { GUIDE_PAGES } from '../../data/guide'
import { NotFound } from '../NotFound'
import { BeforeYouStart } from './BeforeYouStart'
import { Calibrate } from './Calibrate'
import { Commands } from './Commands'
import { Connect } from './Connect'
import { Files } from './Files'
import { FloodMap } from './FloodMap'
import { FirstRun } from './FirstRun'
import { Glossary } from './Glossary'
import { Install } from './Install'
import { Limits } from './Limits'
import { Model } from './Model'
import { Overview } from './Overview'
import { Parameters } from './Parameters'
import { Page } from './parts'
import { Prepare } from './Prepare'
import { Privacy } from './Privacy'
import { Problems } from './Problems'
import { Results } from './Results'
import { Scenarios } from './Scenarios'
import { Experiments } from './Experiments'
import { Scores } from './Scores'
import { YourData } from './YourData'

const TEXTS: Record<string, ComponentType> = {
  'before-you-start': BeforeYouStart,
  install: Install,
  connect: Connect,
  'your-data': YourData,
  prepare: Prepare,
  'first-run': FirstRun,
  calibrate: Calibrate,
  results: Results,
  'flood-map': FloodMap,
  scenarios: Scenarios,
  experiments: Experiments,
  problems: Problems,
  model: Model,
  parameters: Parameters,
  scores: Scores,
  files: Files,
  commands: Commands,
  privacy: Privacy,
  limits: Limits,
  glossary: Glossary,
}

export default function Guide() {
  const { page: slug } = useParams()
  // A link at the bottom of a page must not open the next one at its bottom. The braces matter:
  // in new browsers scrollTo returns a promise, which an effect must not return.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [slug])

  const known = slug !== undefined && Object.hasOwn(TEXTS, slug)
  const Text = slug === undefined ? Overview : known ? TEXTS[slug] : undefined
  if (!Text) return <NotFound />
  const at = GUIDE_PAGES.findIndex((page) => page.slug === slug)
  const before = GUIDE_PAGES[at - 1]
  const after = GUIDE_PAGES[at + 1]

  return (
    <div className="page guide">
      <Contents key={slug} />
      <article className="prose">
        <Text />
        <nav className="guide-turn" aria-label="Previous and next page">
          {before && (
            <Page to={before.slug}>
              <small>Previous</small> {before.title}
            </Page>
          )}
          {after && (
            <Page to={after.slug}>
              <small>Next</small> {after.title}
            </Page>
          )}
        </nav>
      </article>
    </div>
  )
}

/** Open beside the text on a wide screen, and folded above it on a phone (see the styles). */
function Contents() {
  return (
    <details className="guide-contents" open={window.innerWidth > 900}>
      <summary>Contents of the guide</summary>
      <nav aria-label="Guide">
        <NavLink to="/guide" end>
          Overview
        </NavLink>
        {(['User guide', 'Reference'] as const).map((part) => (
          <section key={part}>
            <h2>{part}</h2>
            <ul>
              {GUIDE_PAGES.filter((page) => page.part === part).map((page) => (
                <li key={page.slug}>
                  <NavLink to={`/guide/${page.slug}`}>{page.title}</NavLink>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </nav>
    </details>
  )
}
