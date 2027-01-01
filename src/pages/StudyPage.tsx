import { useCallback, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { ActionError } from '../components/ActionError'
import { ConfirmButton } from '../components/ConfirmButton'
import { ModelersOnly } from '../components/ModelersOnly'
import { Notes } from '../components/study/Notes'
import { api } from '../data/api'
import type { StudyDetail } from '../data/studies'
import { useAction } from '../data/useAction'
import { once, usePolling } from '../data/usePolling'

/** One research question, what people state about it, and its experiments. */
export function StudyPage() {
  const { id = '' } = useParams()
  return <ModelersOnly title="Study">{() => <Opened key={id} id={id} />}</ModelersOnly>
}

function Opened({ id }: { id: string }) {
  const load = useCallback(async () => {
    const study = await api.study(id)
    return { study, project: (await api.project(study.project_id)).project }
  }, [id])
  const { data, error, reload } = usePolling(load, once)
  if (!data) return error ? <ActionError error={error} /> : <p role="status">Loading…</p>
  const { study, project } = data
  const closed = study.archived || project.archived
  return (
    <>
      <p>
        <Link to={`/scenarios/projects/${project.id}`}>{project.title}</Link>
      </p>
      <h2>{study.title}</h2>
      <p className="lead lines">{study.question}</p>
      {closed && (
        <p className="note">
          <strong>{study.archived ? 'This study' : 'The project'} is archived.</strong> Nothing can
          be added until you take it back.
        </p>
      )}
      {!closed && study.experiments.length === 0 && (
        <section className="first-steps" aria-labelledby="next">
          <h2 id="next">What to do now</h2>
          <ol>
            <li aria-current="step">
              <h3>Design an experiment</h3>
              <p>Four short steps: the basin, what changes, where to compare, and start.</p>
              <Link className="button primary" to={`/studies/${id}/new-experiment`}>
                Begin
              </Link>
            </li>
            <li>
              <h3>Write what you expect</h3>
              <p>
                You can skip this. Written before the results, it counts as a hypothesis. The place
                for it is below.
              </p>
            </li>
          </ol>
        </section>
      )}
      <section aria-labelledby="before">
        <h2 id="before">Hypotheses and assumptions</h2>
        <p className="muted">
          Written by you. The date shows whether it was there before the results.
        </p>
        <Notes
          studyId={id}
          notes={study.notes}
          kinds={['hypothesis', 'assumption', 'limitation']}
          closed={closed}
          reload={reload}
        />
      </section>
      <section aria-labelledby="experiments">
        <h2 id="experiments">Experiments</h2>
        <p>
          An experiment runs one model several times, with one thing different each time, and
          compares the floods.
        </p>
        {study.experiments.length === 0 && <p className="muted">No experiments yet.</p>}
        <ul className="rows">
          {study.experiments.map((experiment) => (
            <li key={experiment.id}>
              <span>
                <Link to={`/experiments/${experiment.id}`}>
                  <strong>{experiment.title}</strong>
                </Link>
                <small>Made {new Date(experiment.created_at).toLocaleString()}</small>
              </span>
            </li>
          ))}
        </ul>
        {!closed && study.experiments.length > 0 && (
          <Link className="button primary" to={`/studies/${id}/new-experiment`}>
            New experiment
          </Link>
        )}
      </section>
      <section aria-labelledby="after">
        <h2 id="after">Interpretation</h2>
        <p className="muted">
          Written by you, about the whole study. Each experiment has a place of its own too.
        </p>
        <Notes
          studyId={id}
          notes={study.notes}
          kinds={['interpretation']}
          closed={closed}
          reload={reload}
        />
      </section>
      <Settings key={study.updated_at} {...{ study, reload }} />
    </>
  )
}

function Settings({ study, reload }: { study: StudyDetail; reload: () => void }) {
  const navigate = useNavigate()
  const { busy, error, problems, run } = useAction()
  const [title, setTitle] = useState(study.title)
  const [question, setQuestion] = useState(study.question)
  const change = (body: Parameters<typeof api.changeStudy>[1]) =>
    void run(async () => {
      await api.changeStudy(study.id, body)
      reload()
    })
  const save = (event: FormEvent) => {
    event.preventDefault()
    change({ title, question })
  }
  return (
    <section aria-labelledby="settings" className="manage">
      <h2 id="settings">About this study</h2>
      <details>
        <summary>Name and question</summary>
        <form className="start-form" onSubmit={save}>
          <StudyFields {...{ title, setTitle, question, setQuestion }} />
          <div>
            <button className="button" disabled={busy}>
              Save
            </button>
          </div>
        </form>
      </details>
      <ActionError error={error} problems={problems} />
      <div className="row-actions">
        <button
          type="button"
          className="button small"
          disabled={busy}
          onClick={() => change({ archived: !study.archived })}
        >
          {study.archived ? 'Take it back from the archive' : 'Archive the study'}
        </button>
        <ConfirmButton
          label="Delete the study"
          question="Only a study without experiments can be deleted."
          yes="Yes, delete"
          no="Keep it"
          busy={busy}
          onConfirm={() =>
            void run(async () => {
              await api.deleteStudy(study.id)
              await navigate(`/scenarios/projects/${study.project_id}`)
            })
          }
        />
      </div>
    </section>
  )
}

export function StudyFields(props: {
  title: string
  setTitle: (title: string) => void
  question: string
  setQuestion: (question: string) => void
}) {
  return (
    <>
      <label>
        Name of the study
        <input
          className="app-auth-input"
          value={props.title}
          onChange={(event) => props.setTitle(event.target.value)}
          maxLength={120}
          pattern=".*\S.*"
          title="Some text"
          required
        />
      </label>
      <label>
        Research question
        <textarea
          className="app-auth-input"
          rows={2}
          value={props.question}
          onChange={(event) => props.setQuestion(event.target.value)}
          maxLength={2000}
          placeholder="How do floods at the outlet change when the grassland becomes a town?"
          required
        />
      </label>
    </>
  )
}
