import { useSearchParams } from 'react-router'
import { ModelersOnly } from '../components/ModelersOnly'
import { ProjectChoice } from '../components/prepare/ProjectChoice'
import { ProjectSteps } from '../components/prepare/ProjectSteps'
import type { User } from '../data/api'
import { useLinked } from '../data/useBasins'

export function PrepareData() {
  return <ModelersOnly title="Prepare data">{(user) => <Prepare user={user} />}</ModelersOnly>
}

function Prepare({ user }: { user: User }) {
  const [query] = useSearchParams()
  const { computers, error } = useLinked()
  const path = query.get('project')
  if (path) return <ProjectSteps key={path} path={path} user={user} computers={computers} />
  return (
    <>
      <p className="lead">
        Turn your own maps and measurements into a basin that a model can use. You go one step at a
        time, and see each map and table before you go on.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!computers && !error && <p role="status">Looking for your computer…</p>}
      {computers && <ProjectChoice computers={computers} />}
    </>
  )
}
