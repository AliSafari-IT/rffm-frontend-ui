import { useState, type FormEvent } from 'react'
import { api } from '../../data/api'
import { KIND_TEXTS, type Note } from '../../data/studies'
import { useAction } from '../../data/useAction'
import { ActionError } from '../ActionError'
import { ConfirmButton } from '../ConfirmButton'

/** What people wrote, of one or more kinds. A note never changes, but can be withdrawn. */
export function Notes(props: {
  studyId: string
  notes: Note[]
  kinds: Note['kind'][]
  /** New notes are about this experiment. Left out: about the whole study. */
  experimentId?: string
  closed: boolean
  reload: () => void
}) {
  const { studyId, notes, kinds, experimentId, closed, reload } = props
  const shown = notes.filter((note) => kinds.includes(note.kind))
  return (
    <>
      {kinds.map((kind) => {
        const all = shown.filter((note) => note.kind === kind)
        return (
          all.length > 0 && (
            <div key={kind} className="statements">
              <h3>{KIND_TEXTS[kind].many}</h3>
              <ul>
                {all.map((note) => (
                  <Statement key={note.id} {...{ studyId, note, closed, reload }} />
                ))}
              </ul>
            </div>
          )
        )
      })}
      {shown.length === 0 && <p className="muted">Nothing is written down yet.</p>}
      {!closed && <NewNote {...{ studyId, kinds, experimentId, reload }} />}
    </>
  )
}

function Statement(props: { studyId: string; note: Note; closed: boolean; reload: () => void }) {
  const { studyId, note, closed, reload } = props
  const { busy, error, run } = useAction()
  const written = new Date(note.created_at).toLocaleString()
  return (
    <li>
      <p className="lines">{note.withdrawn_at ? <del>{note.text}</del> : note.text}</p>
      <small className="muted">
        Written {written}
        {note.withdrawn_at && `, withdrawn ${new Date(note.withdrawn_at).toLocaleString()}`}
      </small>
      {!closed && !note.withdrawn_at && (
        <ConfirmButton
          label="Withdraw"
          name={`Withdraw: ${note.text.slice(0, 60)}`}
          question="It stays on the page, crossed out."
          yes="Yes, withdraw"
          no="Keep it"
          busy={busy}
          onConfirm={() =>
            void run(async () => {
              await api.withdrawNote(studyId, note.id)
              reload()
            })
          }
        />
      )}
      <ActionError error={error} />
    </li>
  )
}

function NewNote(props: {
  studyId: string
  kinds: Note['kind'][]
  experimentId?: string
  reload: () => void
}) {
  const { studyId, kinds, experimentId, reload } = props
  const { busy, error, problems, run } = useAction()
  const [kind, setKind] = useState(kinds[0]!)
  const [text, setText] = useState('')
  const { one, help } = KIND_TEXTS[kind]
  const add = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      await api.addNote(studyId, { kind, text, experiment_id: experimentId ?? null })
      setText('')
      reload()
    })
  }
  return (
    <form className="start-form" onSubmit={add}>
      {kinds.length > 1 && (
        <label>
          Kind of statement
          <select value={kind} onChange={({ target }) => setKind(target.value as Note['kind'])}>
            {kinds.map((each) => (
              <option key={each} value={each}>
                {KIND_TEXTS[each].one}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        New {one}
        <textarea
          className="app-auth-input"
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
          maxLength={4000}
          required
        />
        <small className="muted">{help} It cannot be changed later, only withdrawn.</small>
      </label>
      <div>
        <button className="button small" disabled={busy || !text.trim()}>
          Add the {one}
        </button>
      </div>
      <ActionError error={error} problems={problems} />
    </form>
  )
}
